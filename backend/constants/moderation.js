const OTHER_REASON = 'Autre';
const REPORT_REASONS = ['Harcèlement ou menaces', 'Propos ou contenu déplacé', 'Faux profil ou arnaque', 'Personne mineure', OTHER_REASON];
// Traités en premier : le CDC §17 prévoit une procédure particulière pour les menaces et les mineurs.
const PRIORITY_REASONS = ['Harcèlement ou menaces', 'Personne mineure'];
const DECISIONS = ['dismissed', 'warning', 'suspension', 'ban'];

module.exports = { REPORT_REASONS, OTHER_REASON, PRIORITY_REASONS, DECISIONS };
