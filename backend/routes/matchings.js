const express = require('express');
const ContactAttempt = require('../models/ContactAttempt');
const Matching = require('../models/Matching');
const Trip = require('../models/Trip');
const User = require('../models/User');
const schemas = require('../schemas');
const validate = require('../middleware/validate');
const { verifyToken } = require('../middleware/auth');
const { assertEmailVerified, findMatches, matchingKey, presentPerson, PERSON_FIELDS } = require('../services/matching');
const { findConversation, isArchived, listMessages, countUnread } = require('../services/messages');
const { blockedIds, isBlocked } = require('../services/blocks');
const mailer = require('../services/mailer');
const { fromDay, toDay, today } = require('../lib/dates');
const logger = require('../lib/logger');
const { ApiError } = require('../lib/errors');
const { contactRequestsTotal } = require('../metrics');

const router = express.Router();

const MAX_PENDING_REQUESTS = 20;
const MAX_DAILY_REQUESTS = 20;
const DAY_MS = 24 * 60 * 60 * 1000;

router.use(verifyToken);

const notify = (delivery) => delivery.catch((err) => logger.error('Email non envoyé', { err }));
const requestNotFound = () => new ApiError(404, 'MATCHING_NOT_FOUND', 'Cette demande n’est plus en attente');
const alreadyRequested = () => new ApiError(409, 'ALREADY_REQUESTED', 'Une demande existe déjà avec cette personne');

// Enregistre la tentative avant de compter : des envois simultanés ne peuvent pas dépasser la limite.
async function recordAttempt(requester, recipient) {
  let attempt;
  try {
    attempt = await ContactAttempt.create({ requester, recipient });
  } catch (err) {
    if (err.code === 11000) {throw new ApiError(409, 'RECENTLY_REQUESTED', 'Vous avez déjà contacté cette personne ces derniers jours');}
    throw err;
  }
  const sentToday = await ContactAttempt.countDocuments({ requester, createdAt: { $gt: new Date(Date.now() - DAY_MS) } });
  if (sentToday > MAX_DAILY_REQUESTS) {
    await attempt.deleteOne();
    throw new ApiError(429, 'TOO_MANY_REQUESTS', 'Vous avez envoyé beaucoup de demandes aujourd’hui. Réessayez demain.');
  }
  return attempt;
}

function present(matching, userId, unread = 0) {
  const isSender = matching.requester._id.equals(userId);
  // Le demandeur montre ses jours en envoyant sa demande ; ceux du destinataire attendent son accord.
  const showDates = matching.status === 'accepted' || (matching.status === 'pending' && !isSender);
  return {
    id: matching._id,
    direction: isSender ? 'sent' : 'received',
    status: matching.status,
    score: matching.score,
    city: matching.city,
    startDate: showDates ? toDay(matching.startDate) : null,
    endDate: showDates ? toDay(matching.endDate) : null,
    conversation: matching.status === 'accepted' ? { unread, archived: isArchived(matching) } : null,
    person: presentPerson(isSender ? matching.recipient : matching.requester),
  };
}

const withPeople = (query) => query.populate('requester recipient', PERSON_FIELDS);

router.get('/', async (req, res) => {
  const { id } = req.user;
  const [matchings, blocked] = await Promise.all([
    withPeople(Matching.find({ $or: [{ requester: id }, { recipient: id }] }).sort({ createdAt: -1 })),
    blockedIds(id),
  ]);
  const visible = matchings.filter(({ requester, recipient }) =>
    requester && recipient && !blocked.has(requester.id) && !blocked.has(recipient.id));
  res.json(await Promise.all(visible.map(async (matching) =>
    present(matching, id, matching.status === 'accepted' ? await countUnread(matching, id) : 0))));
});

router.post('/', validate(schemas.createMatching), async (req, res) => {
  const { tripId, userId } = req.valid.body;
  const [user, trip] = await Promise.all([
    User.findById(req.user.id),
    Trip.findOne({ _id: tripId, owner: req.user.id }),
  ]);
  if (!user || !trip) {throw new ApiError(404, 'TRIP_NOT_FOUND', 'Voyage non trouvé');}
  assertEmailVerified(user);
  // La compatibilité est recalculée ici : le client ne peut contacter que des profils qui lui sont proposés.
  const candidate = user.role === 'Voyageur' && (await findMatches(trip, user)).find((match) => match.user._id.equals(userId));
  if (!candidate) {throw new ApiError(404, 'MATCH_NOT_FOUND', 'Ce profil n’est plus disponible');}
  if (candidate.matching) {throw alreadyRequested();}
  if (await Matching.countDocuments({ requester: user._id, status: 'pending' }) >= MAX_PENDING_REQUESTS) {
    throw new ApiError(429, 'TOO_MANY_REQUESTS', `Vous avez déjà ${MAX_PENDING_REQUESTS} demandes en attente de réponse`);
  }

  const attempt = await recordAttempt(user._id, candidate.user._id);
  let created;
  try {
    created = await Matching.create({
      key: matchingKey(trip, candidate),
      requester: user._id,
      recipient: candidate.user._id,
      requesterTrip: trip._id,
      recipientTrip: candidate.trip?._id,
      recipientStart: candidate.trip?.startDate,
      recipientEnd: candidate.trip?.endDate,
      city: trip.destination,
      startDate: fromDay(candidate.stay.startDate),
      endDate: fromDay(candidate.stay.endDate),
      score: candidate.score,
    });
  } catch (err) {
    await attempt.deleteOne();
    if (err.code === 11000) {throw alreadyRequested();} // les deux se sont contactés en même temps
    throw err;
  }
  contactRequestsTotal.inc();
  const matching = await withPeople(Matching.findById(created._id));
  const recipient = await User.findById(created.recipient).select('email');
  if (recipient) {notify(mailer.sendContactRequest(recipient));}
  res.status(201).json(present(matching, user._id));
});

router.get('/:id/messages', validate(schemas.objectId, 'params'), validate(schemas.messagePage, 'query'), async (req, res) => {
  const matching = await findConversation(req.valid.params.id, req.user.id);
  res.json({ contact: present(matching, req.user.id), ...await listMessages(matching, req.valid.query.before) });
});

router.patch('/:id', validate(schemas.objectId, 'params'), validate(schemas.answerMatching), async (req, res) => {
  const { status } = req.valid.body;
  const request = await Matching.findOne({ _id: req.valid.params.id, recipient: req.user.id }).select('requester');
  if (request && await isBlocked(request.requester, req.user.id)) {throw requestNotFound();}
  const matching = await withPeople(Matching.findOneAndUpdate(
    { _id: req.valid.params.id, recipient: req.user.id, status: 'pending', endDate: { $gte: fromDay(today()) } },
    { $set: { status, respondedAt: new Date() } },
    { returnDocument: 'after' }
  ));
  if (!matching?.requester) {
    throw requestNotFound();
  }
  if (status === 'accepted') {
    notify(mailer.sendContactAccepted(await User.findById(matching.requester._id).select('email')));
  }
  res.json(present(matching, req.user.id));
});

module.exports = router;
