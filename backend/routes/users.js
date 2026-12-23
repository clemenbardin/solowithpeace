const express = require('express');
const bcrypt = require('bcryptjs');
const Matching = require('../models/Matching');
const Report = require('../models/Report');
const Trip = require('../models/Trip');
const User = require('../models/User');
const schemas = require('../schemas');
const validate = require('../middleware/validate');
const { verifyToken } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimit');
const { eraseAccount } = require('../services/accounts');
const mailer = require('../services/mailer');
const { messagesSentBy } = require('../services/messages');
const sessions = require('../services/sessions');
const { buildInitials, ownProfile } = require('../services/profile');
const { removePendingLocalMatchings } = require('../services/matching');
const { toDay } = require('../lib/dates');
const { resolveCity } = require('../lib/cities');
const logger = require('../lib/logger');
const { ApiError } = require('../lib/errors');
const { INTERESTS, CONSENT_VERSION } = require('../constants/profile');

const router = express.Router();

const notFound = () => new ApiError(404, 'USER_NOT_FOUND', 'Utilisateur non trouvé');

function missingSteps(user) {
  const { timeSlots, activityTypes, groupSize } = user.preferences || {};
  return [
    // D'anciens comptes ont des intérêts libres, inutilisables par le matching.
    !user.interests.some((interest) => INTERESTS.includes(interest)) && 'interests',
    !(timeSlots?.length && activityTypes?.length && groupSize) && 'preferences',
    !user.consents.length && 'consent',
  ].filter(Boolean);
}

router.get('/me', verifyToken, async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) {throw notFound();}
  res.json(ownProfile(user));
});

router.patch('/me', verifyToken, validate(schemas.updateProfile), async (req, res) => {
  const { consent, completeOnboarding, role, local, ...changes } = req.valid.body;
  const user = await User.findById(req.user.id);
  if (!user) {throw notFound();}

  const before = { role: user.role, cityKey: user.local?.cityKey };
  user.set(changes);
  if (changes.name) {user.avatar_initials = buildInitials(changes.name);}
  if (role) {
    if (user.role === 'Admin') {throw new ApiError(403, 'FORBIDDEN', 'Un administrateur ne peut pas changer de rôle');}
    user.role = role;
  }
  if (local) {
    if (user.role !== 'Local') {throw new ApiError(403, 'LOCALS_ONLY', 'Seul un profil local peut indiquer ses disponibilités');}
    const { name, key } = resolveCity(local.city);
    user.local = { ...local, city: name, cityKey: key };
  }
  if (consent && !user.consents.length) {user.consents.push({ version: CONSENT_VERSION });}
  if (completeOnboarding) {
    const missing = missingSteps(user);
    if (missing.length) {throw new ApiError(422, 'ONBOARDING_INCOMPLETE', 'Votre profil est incomplet', missing);}
    user.onboardingCompletedAt ??= new Date();
  }
  await user.save();
  // Des demandes reçues pour une ville ou un rôle quittés n'ont plus de sens.
  if (before.role !== user.role || before.cityKey !== user.local?.cityKey) {await removePendingLocalMatchings(user._id);}
  res.json(ownProfile(user));
});

// Droit d'accès (RGPD) : tout ce que le membre a fourni, sans les données des autres.
router.get('/me/export', authLimiter, verifyToken, async (req, res) => {
  const { id } = req.user;
  const [user, trips, contacts, reports, messages] = await Promise.all([
    User.findById(id),
    Trip.find({ owner: id }).sort({ startDate: 1 }),
    Matching.find({ $or: [{ requester: id }, { recipient: id }] }).sort({ createdAt: 1 }),
    Report.find({ author: id }).sort({ createdAt: 1 }),
    messagesSentBy(id),
  ]);
  if (!user) {throw notFound();}
  res.json({
    profile: ownProfile(user),
    consents: user.consents,
    trips: trips.map(({ destination, startDate, endDate }) => ({ destination, startDate: toDay(startDate), endDate: toDay(endDate) })),
    contacts: contacts.map(({ city, status, requester, createdAt }) => ({ city, status, direction: requester.equals(id) ? 'sent' : 'received', createdAt })),
    messages,
    reports: reports.map(({ reason, details, createdAt }) => ({ reason, details, createdAt })),
  });
});

router.delete('/me', authLimiter, verifyToken, validate(schemas.deleteAccount), async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) {throw notFound();}
  if (user.role === 'Admin') {throw new ApiError(403, 'FORBIDDEN', 'Un compte administrateur ne se supprime pas ici');}
  // Un compte Google n'a pas de mot de passe à vérifier.
  if (user.password && !await bcrypt.compare(req.valid.body.password || '', user.password)) {
    throw new ApiError(403, 'INVALID_PASSWORD', 'Mot de passe incorrect');
  }
  await eraseAccount(user._id);
  sessions.clear(res);
  mailer.sendAccountDeleted(user).catch((err) => logger.error('Email non envoyé', { err }));
  res.status(204).end();
});

module.exports = router;
