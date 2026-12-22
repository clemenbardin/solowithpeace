// Taxonomie du CDC §7.1. Le frontend en garde une copie (frontend/lib/profile.ts), comparée par un test.
module.exports = {
  ROLES: ['Voyageur', 'Local', 'Admin'],
  SELECTABLE_ROLES: ['Voyageur', 'Local'],
  INTERESTS: [
    'Gastronomie', 'Street art', 'Randonnée', 'Musées', 'Vie nocturne', 'Sport', 'Photographie', 'Lecture',
    'Cinéma & séries', 'Tech', 'Spiritualité & bien-être', 'Engagement & associatif',
  ],
  TIME_SLOTS: ['Matin', 'Après-midi', 'Soirée'],
  ACTIVITY_TYPES: ['Café & discussion', 'Repas', 'Visite culturelle', 'Sortie nature', 'Activité sportive', 'Sortie nocturne'],
  GROUP_SIZES: ['En duo', 'Petit groupe', 'Grand groupe'],
  WEEKDAYS: ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'],
  CONSENT_VERSION: '2026-12',
};
