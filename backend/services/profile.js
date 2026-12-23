const buildInitials = (name) => name.trim().split(/\s+/).map((n) => n[0]).join('').toUpperCase().slice(0, 2);

const firstName = (user) => user.name.split(/\s+/)[0];

// Profil renvoyé à son propriétaire uniquement.
const ownProfile = (user) => ({
  id: user._id,
  email: user.email,
  name: user.name,
  role: user.role,
  avatar_initials: user.avatar_initials,
  bio: user.bio || '',
  interests: user.interests,
  preferences: {
    timeSlots: user.preferences?.timeSlots || [],
    activityTypes: user.preferences?.activityTypes || [],
    groupSize: user.preferences?.groupSize || null,
  },
  local: user.local?.city
    ? { city: user.local.city, weekdays: user.local.weekdays, paused: Boolean(user.local.paused) }
    : null,
  hasPassword: Boolean(user.password),
  emailVerified: Boolean(user.emailVerifiedAt),
  hasConsented: user.consents.length > 0,
  onboardingCompleted: Boolean(user.onboardingCompletedAt),
  createdAt: user.createdAt,
});

module.exports = { buildInitials, firstName, ownProfile };
