// Pondération du CDC §6.1.2
const WEIGHTS = { interests: 60, preferences: 25, profileType: 15 };
const MIN_SCORE = 40;

const shared = (a, b) => a.filter((item) => b.includes(item));

// Part commune à deux listes, entre 0 et 1 (indice de Dice) : avoir coché beaucoup de cases n'avantage pas.
const similarity = (a, b) => (a.length + b.length ? (2 * shared(a, b).length) / (a.length + b.length) : 0);

function preferenceSimilarity(a, b) {
  const parts = [
    similarity(a.timeSlots, b.timeSlots),
    similarity(a.activityTypes, b.activityTypes),
    a.groupSize === b.groupSize ? 1 : 0,
  ];
  return parts.reduce((sum, part) => sum + part, 0) / parts.length;
}

// Le CDC ne précise pas ce critère : un habitant connaît la ville, il apporte plus qu'un second visiteur.
const profileTypeAffinity = (candidate) => (candidate.role === 'Local' ? 1 : 0.5);

function scoreMatch(traveller, candidate) {
  return Math.round(
    WEIGHTS.interests * similarity(traveller.interests, candidate.interests)
    + WEIGHTS.preferences * preferenceSimilarity(traveller.preferences, candidate.preferences)
    + WEIGHTS.profileType * profileTypeAffinity(candidate)
  );
}

module.exports = { scoreMatch, shared, MIN_SCORE };
