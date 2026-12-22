const bcrypt = require('bcryptjs');
const { INTERESTS, TIME_SLOTS, ACTIVITY_TYPES, GROUP_SIZES, WEEKDAYS, CONSENT_VERSION } = require('../../constants/profile');
const { buildInitials } = require('../../services/profile');

const VOYAGEUR_COUNT = Number(process.env.SEED_VOYAGEUR_COUNT) || 24;

const FIRST_NAMES = [
  'Léa', 'Hugo', 'Chloé', 'Lucas', 'Emma', 'Nathan', 'Camille', 'Louis',
  'Manon', 'Arthur', 'Julie', 'Raphaël', 'Sarah', 'Tom', 'Inès', 'Maxime',
  'Clara', 'Antoine', 'Zoé', 'Paul', 'Margot', 'Gabriel', 'Élise', 'Théo',
  'Anaïs', 'Julien', 'Lina', 'Noah', 'Océane', 'Victor',
];

const LAST_NAMES = [
  'Martin', 'Bernard', 'Dubois', 'Thomas', 'Robert', 'Richard', 'Petit',
  'Durand', 'Leroy', 'Moreau', 'Simon', 'Laurent', 'Lefebvre', 'Michel',
  'Garcia', 'David', 'Bertrand', 'Roux', 'Vincent', 'Fournier', 'Girard',
  'Bonnet', 'Dupont', 'Lambert', 'Fontaine', 'Renard', 'Koulibaly', 'Petit',
];

const COUNTRIES = [
  'France', 'Belgique', 'Suisse', 'Canada', 'Espagne', 'Italie', 'Portugal',
  'Allemagne', 'Maroc', 'Sénégal', 'Japon', 'Brésil',
];

const LANGUAGE_POOL = [
  'Français', 'Anglais', 'Espagnol', 'Allemand', 'Italien', 'Portugais', 'Arabe', 'Japonais',
];

const BIOS = [
  'Voyageuse solo depuis 3 ans, j’aime les groupes calmes et bien organisés.',
  'Toujours partant pour une rando matinale et un bon resto le soir.',
  'Je voyage pour rencontrer des gens et découvrir des cultures différentes.',
  'Fan de grands espaces et de couchers de soleil en montagne.',
  'Curieux de tout, surtout les marchés locaux et la street food.',
  'Première expérience en groupe, motivé et ponctuel.',
  'Photographe amateur, je documente chaque escale.',
  'Plutôt chill le jour, festif le soir — l’équilibre parfait.',
  'Passionné de randonnée et de cartes IGN.',
  'En quête de voyages qui mélangent nature et rencontres.',
];

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function pickMany(arr, count) {
  const copy = [...arr];
  const result = [];
  const n = Math.min(count, copy.length);
  for (let i = 0; i < n; i++) {
    const idx = Math.floor(Math.random() * copy.length);
    result.push(copy.splice(idx, 1)[0]);
  }
  return result;
}

// Champs d'un compte ayant terminé son onboarding.
function completedProfile() {
  const now = new Date();
  return {
    emailVerifiedAt: now,
    onboardingCompletedAt: now,
    consents: [{ version: CONSENT_VERSION, acceptedAt: now }],
    preferences: {
      timeSlots: pickMany(TIME_SLOTS, 2),
      activityTypes: pickMany(ACTIVITY_TYPES, 3),
      groupSize: pick(GROUP_SIZES),
    },
  };
}

function buildUser({ index, passwordHash, overrides = {} }) {
  const first = pick(FIRST_NAMES);
  const last = pick(LAST_NAMES);
  const name = `${first} ${last}`;

  return {
    email: `voyageur${index}@swp.test`,
    password: passwordHash,
    name,
    role: 'Voyageur',
    avatar_initials: buildInitials(name),
    country: pick(COUNTRIES),
    languages: pickMany(LANGUAGE_POOL, 1 + Math.floor(Math.random() * 2)),
    interests: pickMany(INTERESTS, 2 + Math.floor(Math.random() * 2)),
    bio: pick(BIOS),
    ...completedProfile(),
    ...overrides,
  };
}

async function buildCoreUsers() {
  const hash = (pwd) => bcrypt.hash(pwd, 10);
  return [
    {
      email: 'admin@admin.com',
      password: await hash('admin'),
      name: 'Admin SWP',
      role: 'Admin',
      avatar_initials: 'AS',
      bio: 'Organisateur SoloWithPeace, adepte des itinéraires fluides et des groupes bienveillants.',
      country: 'France',
      languages: ['Français', 'Anglais'],
      interests: ['Musées', 'Randonnée'],
    },
    {
      email: 'alice@example.com',
      password: await hash('alice123'),
      name: 'Alice Martin',
      role: 'Voyageur',
      avatar_initials: 'AM',
      bio: 'Voyageuse curieuse, toujours partante pour découvrir une ville à pied.',
      country: 'Belgique',
      languages: ['Français', 'Anglais', 'Espagnol'],
      interests: ['Photographie', 'Gastronomie', 'Musées'],
    },
    {
      email: 'bob@example.com',
      password: await hash('bob123'),
      name: 'Bob Dupont',
      role: 'Voyageur',
      avatar_initials: 'BD',
      bio: 'Fan de nature et de grands espaces, plutôt trek au lever du soleil.',
      country: 'Suisse',
      languages: ['Français', 'Allemand'],
      interests: ['Randonnée', 'Sport', 'Photographie'],
    },
    {
      email: 'lea@example.com',
      password: await hash('lea123'),
      name: 'Léa Bernard',
      role: 'Voyageur',
      avatar_initials: 'LB',
      bio: 'Premier voyage en solo, j’adore les marchés et les petites tables.',
      country: 'France',
      languages: ['Français', 'Anglais'],
      interests: ['Gastronomie', 'Photographie', 'Lecture'],
    },
    {
      email: 'thomas@example.com',
      password: await hash('thomas123'),
      name: 'Thomas Renard',
      role: 'Voyageur',
      avatar_initials: 'TR',
      bio: 'En déplacement régulier, libre en soirée pour un café ou une expo.',
      country: 'France',
      languages: ['Français', 'Anglais'],
      interests: ['Gastronomie', 'Musées', 'Tech'],
    },
    {
      email: 'user@user.com',
      password: await hash('user'),
      name: 'User Test',
      role: 'Voyageur',
      avatar_initials: 'UT',
      bio: 'Nouveau membre, prêt à tester ses premières aventures en groupe.',
      country: 'France',
      languages: ['Français'],
      interests: ['Cinéma & séries', 'Tech'],
    },
    {
      email: 'amina@example.com',
      password: await hash('amina123'),
      name: 'Amina Lopez',
      role: 'Local',
      avatar_initials: 'AL',
      bio: 'Professeure à Barcelone, j’aime faire découvrir ma ville.',
      country: 'Espagne',
      languages: ['Espagnol', 'Français'],
      interests: ['Gastronomie', 'Street art', 'Musées'],
      local: { city: 'Barcelone', cityKey: 'barcelone', weekdays: WEEKDAYS.slice(4), paused: false },
    },
    {
      email: 'karim@example.com',
      password: await hash('karim123'),
      name: 'Karim Haddad',
      role: 'Local',
      avatar_initials: 'KH',
      bio: 'Lyonnais depuis toujours, je connais les bons bouchons.',
      country: 'France',
      languages: ['Français', 'Arabe'],
      interests: ['Gastronomie', 'Cinéma & séries', 'Lecture'],
      local: { city: 'Lyon', cityKey: 'lyon', weekdays: WEEKDAYS.slice(0, 5), paused: false },
    },
  ].map((user) => ({ ...completedProfile(), ...user }));
}

async function buildVoyageurs(count) {
  const passwordHash = await bcrypt.hash('password123', 10);
  return Array.from({ length: count }, (_, i) => buildUser({ index: i + 1, passwordHash }));
}

module.exports = {
  VOYAGEUR_COUNT,
  buildCoreUsers,
  buildVoyageurs,
};
