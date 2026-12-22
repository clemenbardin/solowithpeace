const express = require('express');
const Trip = require('../models/Trip');
const TripWindow = require('../models/TripWindow');
const User = require('../models/User');
const schemas = require('../schemas');
const validate = require('../middleware/validate');
const { verifyToken } = require('../middleware/auth');
const { assertEmailVerified, findMatches, presentPerson, syncMatchings, removeTripMatchings } = require('../services/matching');
const { resolveCity } = require('../lib/cities');
const { toDay, fromDay, today, addDays } = require('../lib/dates');
const { ApiError } = require('../lib/errors');
const { tripsCreatedTotal } = require('../metrics');

const router = express.Router();

const MAX_UPCOMING_TRIPS = 20;
const MAX_WINDOWS_PER_CITY = 4; // sur 7 jours, voir TripWindow

// Un voyage n'est visible que par son propriétaire ; pour les autres il n'existe pas.
router.use(verifyToken);
router.param('id', (req, res, next) => validate(schemas.objectId, 'params')(req, res, next));

const notFound = () => new ApiError(404, 'TRIP_NOT_FOUND', 'Voyage non trouvé');

function phaseOf(trip) {
  if (toDay(trip.endDate) < today()) {return 'completed';}
  return toDay(trip.startDate) > today() ? 'upcoming' : 'ongoing';
}

const present = (trip) => ({
  id: trip._id,
  destination: trip.destination,
  startDate: toDay(trip.startDate),
  endDate: toDay(trip.endDate),
  status: phaseOf(trip),
});

const toFields = ({ destination, startDate, endDate }) => {
  const { name, key } = resolveCity(destination);
  return { destination: name, destinationKey: key, startDate: fromDay(startDate), endDate: fromDay(endDate) };
};

// Une tolérance d'un jour : « aujourd'hui » dépend du fuseau horaire du visiteur.
function assertNotPast(startDate) {
  if (startDate < addDays(today(), -1)) {
    const message = 'La date d’arrivée est déjà passée';
    throw new ApiError(400, 'VALIDATION_ERROR', message, [{ field: 'startDate', message }]);
  }
}

async function assertNoDuplicate(owner, fields, ignoredId) {
  const duplicate = await Trip.exists({
    owner,
    _id: { $ne: ignoredId },
    destinationKey: fields.destinationKey,
    startDate: { $lte: fields.endDate },
    endDate: { $gte: fields.startDate },
  });
  if (duplicate) {
    throw new ApiError(409, 'TRIP_OVERLAP', `Vous avez déjà un voyage à ${fields.destination} à ces dates`);
  }
}

// Enregistre avant de compter : des envois simultanés ne peuvent pas dépasser la limite.
async function recordWindow(owner, { destination, destinationKey: cityKey, startDate, endDate }) {
  let attempt;
  try {
    attempt = await TripWindow.create({ owner, cityKey, startDate, endDate });
  } catch (err) {
    if (err.code === 11000) {return;} // dates déjà essayées : rien de nouveau à en apprendre
    throw err;
  }
  if (await TripWindow.countDocuments({ owner, cityKey }) > MAX_WINDOWS_PER_CITY) {
    await attempt.deleteOne();
    throw new ApiError(429, 'TOO_MANY_CHANGES', `Vous avez changé plusieurs fois de dates à ${destination}. Réessayez dans quelques jours.`);
  }
}

router.get('/', async (req, res) => {
  const trips = await Trip.find({ owner: req.user.id }).sort({ startDate: 1 });
  res.json(trips.map(present));
});

router.post('/', validate(schemas.trip), async (req, res) => {
  // Lu en base : le rôle inscrit dans le token peut dater de 15 minutes.
  const user = await User.findById(req.user.id).select('role onboardingCompletedAt');
  if (user?.role !== 'Voyageur') {
    throw new ApiError(403, 'TRAVELLERS_ONLY', 'Seul un profil voyageur peut déclarer un voyage');
  }
  if (!user.onboardingCompletedAt) {
    throw new ApiError(403, 'ONBOARDING_REQUIRED', 'Complétez votre profil avant de déclarer un voyage');
  }
  assertNotPast(req.valid.body.startDate);
  if (await Trip.countDocuments({ owner: user._id, endDate: { $gte: fromDay(today()) } }) >= MAX_UPCOMING_TRIPS) {
    throw new ApiError(409, 'TOO_MANY_TRIPS', `Vous avez déjà ${MAX_UPCOMING_TRIPS} voyages à venir`);
  }
  const fields = toFields(req.valid.body);
  await assertNoDuplicate(user._id, fields);
  await recordWindow(user._id, fields);

  const trip = await Trip.create({ ...fields, owner: user._id });
  tripsCreatedTotal.inc();
  res.status(201).json(present(trip));
});

router.get('/:id', async (req, res) => {
  const trip = await Trip.findOne({ _id: req.params.id, owner: req.user.id });
  if (!trip) {throw notFound();}
  res.json(present(trip));
});

router.get('/:id/matches', async (req, res) => {
  const [trip, user] = await Promise.all([
    Trip.findOne({ _id: req.params.id, owner: req.user.id }),
    User.findById(req.user.id),
  ]);
  if (!trip || !user) {throw notFound();}
  assertEmailVerified(user);
  const matches = user.role === 'Voyageur' ? await findMatches(trip, user) : [];
  // Pas de dates ici : elles révéleraient où se trouve quelqu'un qui n'a rien accepté.
  res.json(matches.map(({ user: person, weekdays, score, sharedInterests, matching }) => ({
    person: presentPerson(person),
    score,
    sharedInterests,
    weekdays: weekdays || null,
    contact: matching ? { status: matching.status, direction: matching.requester.equals(user._id) ? 'sent' : 'received' } : null,
  })));
});

router.put('/:id', validate(schemas.trip), async (req, res) => {
  const trip = await Trip.findOne({ _id: req.params.id, owner: req.user.id });
  if (!trip) {throw notFound();}
  if (phaseOf(trip) === 'completed') {
    throw new ApiError(409, 'TRIP_COMPLETED', 'Un voyage terminé ne peut plus être modifié');
  }
  const { startDate } = req.valid.body;
  if (startDate !== toDay(trip.startDate)) {assertNotPast(startDate);} // séjour en cours : l'arrivée reste valable
  const fields = toFields(req.valid.body);
  await assertNoDuplicate(trip.owner, fields, trip._id);
  await recordWindow(trip.owner, fields);
  await trip.set(fields).save();
  await syncMatchings(trip);
  res.json(present(trip));
});

router.delete('/:id', async (req, res) => {
  const { deletedCount } = await Trip.deleteOne({ _id: req.params.id, owner: req.user.id });
  if (!deletedCount) {throw notFound();}
  await removeTripMatchings(req.params.id);
  res.status(204).end();
});

module.exports = router;
