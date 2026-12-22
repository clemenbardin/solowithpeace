const Matching = require('../models/Matching');
const Message = require('../models/Message');
const Trip = require('../models/Trip');
const User = require('../models/User');
const { INTERESTS, WEEKDAYS } = require('../constants/profile');
const { toDay, fromDay, today, addDays } = require('../lib/dates');
const { ApiError } = require('../lib/errors');
const { scoreMatch, shared, MIN_SCORE } = require('./scoring');

const MAX_SUGGESTIONS = 50;
const MAX_CANDIDATES = 500; // borne le coût d'une recherche sur une ville très demandée
const PERSON_FIELDS = 'name role avatar_initials bio interests preferences local';

function assertEmailVerified(user) {
  if (!user.emailVerifiedAt) {
    throw new ApiError(403, 'EMAIL_UNVERIFIED', 'Confirmez votre adresse email pour découvrir et contacter les autres membres');
  }
}

const later = (a, b) => (a > b ? a : b);
const earlier = (a, b) => (a < b ? a : b);

// Jours communs entre deux séjours, sans les jours déjà passés. Null s'il n'y en a pas.
function commonStay(a, b) {
  const startDate = later(later(toDay(a.startDate), toDay(b.startDate)), today());
  const endDate = earlier(toDay(a.endDate), toDay(b.endDate));
  return startDate <= endDate ? { startDate, endDate } : null;
}

// Jours de la semaine d'un local qui tombent pendant le séjour.
function commonWeekdays(stay, weekdays) {
  const present = new Set();
  for (let day = stay.startDate; day <= stay.endDate && present.size < 7; day = addDays(day, 1)) {
    present.add(WEEKDAYS[(fromDay(day).getUTCDay() + 6) % 7]);
  }
  return WEEKDAYS.filter((weekday) => present.has(weekday) && weekdays.includes(weekday));
}

// Ce qu'un membre voit d'un autre : ni nom complet, ni email, ni dates exactes du séjour.
const presentPerson = (user) => ({
  id: user._id,
  firstName: user.name.split(/\s+/)[0],
  avatar_initials: user.avatar_initials,
  role: user.role,
  bio: user.bio || '',
  interests: user.interests,
});

const eligible = (role, extra) => ({
  role, onboardingCompletedAt: { $ne: null }, emailVerifiedAt: { $ne: null }, interests: { $in: INTERESTS }, ...extra,
});

async function findTravellers(trip) {
  const trips = await Trip.find({
    owner: { $exists: true, $ne: trip.owner },
    destinationKey: trip.destinationKey,
    startDate: { $lte: trip.endDate },
    endDate: { $gte: fromDay(later(toDay(trip.startDate), today())) },
  }).sort({ startDate: 1 }).limit(MAX_CANDIDATES)
    .populate({ path: 'owner', match: eligible('Voyageur'), select: PERSON_FIELDS }).lean();

  const firstTripByOwner = new Map();
  trips.filter(({ owner }) => owner).forEach((other) => {
    const id = other.owner._id.toString();
    if (!firstTripByOwner.has(id)) {firstTripByOwner.set(id, other);}
  });
  return [...firstTripByOwner.values()].map((other) => ({ user: other.owner, trip: other, stay: commonStay(trip, other) }));
}

async function findLocals(trip) {
  const stay = commonStay(trip, trip);
  const locals = await User.find(eligible('Local', {
    _id: { $ne: trip.owner }, 'local.cityKey': trip.destinationKey, 'local.paused': { $ne: true },
  })).select(PERSON_FIELDS).limit(MAX_CANDIDATES).lean();
  return locals.map((user) => ({ user, stay, weekdays: commonWeekdays(stay, user.local.weekdays) }))
    .filter(({ weekdays }) => weekdays.length);
}

// Profils compatibles avec un voyage, du meilleur score au moins bon.
async function findMatches(trip, traveller) {
  if (!commonStay(trip, trip)) {return [];} // séjour terminé
  const [travellers, locals, history] = await Promise.all([
    findTravellers(trip),
    findLocals(trip),
    Matching.find({ $or: [{ requester: trip.owner }, { recipient: trip.owner }] }).lean(),
  ]);
  const otherId = (matching) => (matching.requester.equals(trip.owner) ? matching.recipient : matching.requester).toString();
  const declined = new Set(history.filter(({ status }) => status === 'declined').map(otherId));
  const active = new Map(history
    .filter(({ status, requesterTrip, recipientTrip }) => status !== 'declined' && (trip._id.equals(requesterTrip) || trip._id.equals(recipientTrip)))
    .map((matching) => [otherId(matching), matching]));

  return [...travellers, ...locals]
    .map((candidate) => ({
      ...candidate,
      sharedInterests: shared(traveller.interests, candidate.user.interests).filter((interest) => INTERESTS.includes(interest)),
      score: scoreMatch(traveller, candidate.user),
      matching: active.get(candidate.user._id.toString()),
    }))
    .filter(({ user, sharedInterests, score }) => sharedInterests.length && score >= MIN_SCORE && !declined.has(user._id.toString()))
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_SUGGESTIONS);
}

const matchingKey = (trip, candidate) => (candidate.trip
  ? [trip._id, candidate.trip._id].map(String).sort().join(':')
  : `${trip._id}:local:${candidate.user._id}`);

async function narrowRecipientStay(matching, { startDate, endDate }) {
  const { recipientStart, recipientEnd } = await Matching.findOneAndUpdate(
    { _id: matching._id },
    { $max: { recipientStart: startDate }, $min: { recipientEnd: endDate } },
    { returnDocument: 'after' }
  ) || matching;
  return { startDate: recipientStart, endDate: recipientEnd };
}

// Un contact accepté suit les nouvelles dates communes, et la conversation avec lui.
// S'il n'y en a plus, il garde ses dates : la conversation reste ouverte pour se prévenir.
async function followStay(matching, stay) {
  if (!stay) {return;}
  const endDate = fromDay(stay.endDate);
  await Matching.updateOne({ _id: matching._id }, { startDate: fromDay(stay.startDate), endDate });
  await Message.updateMany({ matching: matching._id }, { endDate });
}

// Après modification d'un voyage : les demandes en attente devenues impossibles sont retirées, les autres suivent les dates.
async function syncMatchings(trip) {
  const active = await Matching.find({ status: { $in: ['pending', 'accepted'] }, $or: [{ requesterTrip: trip._id }, { recipientTrip: trip._id }] })
    .populate('requesterTrip recipientTrip').populate('recipient', 'local');
  for (const matching of active) {
    const { requesterTrip, recipientTrip, recipient } = matching;
    const cityKey = recipientTrip ? recipientTrip.destinationKey : recipient?.local?.cityKey;
    const sameCity = requesterTrip?.destinationKey === cityKey;
    if (matching.status === 'accepted') {
      await followStay(matching, sameCity && commonStay(requesterTrip, recipientTrip || requesterTrip));
      continue;
    }
    // Le destinataire ne doit pas découvrir d'autres jours du demandeur en allongeant son propre séjour.
    const recipientStay = recipientTrip && await narrowRecipientStay(matching, recipientTrip);
    const stay = sameCity && commonStay(requesterTrip, recipientStay || requesterTrip);
    const possible = stay && (recipientTrip || commonWeekdays(stay, recipient.local.weekdays).length);
    if (possible) {
      await Matching.updateOne({ _id: matching._id }, { startDate: fromDay(stay.startDate), endDate: fromDay(stay.endDate) });
    } else {
      await Matching.deleteOne({ _id: matching._id, status: 'pending' });
    }
  }
}

// Les refus sont conservés jusqu'à leur expiration : recréer le voyage ne permet pas de redemander.
async function removeTripMatchings(tripId) {
  const filter = { status: { $ne: 'declined' }, $or: [{ requesterTrip: tripId }, { recipientTrip: tripId }] };
  const ids = await Matching.distinct('_id', filter);
  await Matching.deleteMany(filter); // d'abord l'accès, puis les messages
  await Message.deleteMany({ matching: { $in: ids } });
}

const removePendingLocalMatchings = (userId) =>
  Matching.deleteMany({ recipient: userId, recipientTrip: null, status: 'pending' });

module.exports = {
  assertEmailVerified, PERSON_FIELDS, commonWeekdays, findMatches, matchingKey, presentPerson, syncMatchings, removeTripMatchings, removePendingLocalMatchings,
};
