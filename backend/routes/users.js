const express = require('express');
const User = require('../models/User');
const schemas = require('../schemas');
const validate = require('../middleware/validate');
const { verifyToken } = require('../middleware/auth');
const { buildInitials, ownProfile } = require('../services/profile');
const { removePendingLocalMatchings } = require('../services/matching');
const { resolveCity } = require('../lib/cities');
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

module.exports = router;
