require('dotenv').config();
const mongoose = require('mongoose');

const User = require('../models/User');
const RefreshToken = require('../models/RefreshToken');
const EmailToken = require('../models/EmailToken');
const Trip = require('../models/Trip');
const Testimonial = require('../models/Testimonial');
const FeatureFlag = require('../models/FeatureFlag');
const assertSeedAllowed = require('./assertSeedAllowed');
const { VOYAGEUR_COUNT, buildCoreUsers, buildVoyageurs } = require('./factories/userFactory');
const { buildTrips } = require('./factories/tripFactory');

const FEATURE_FLAGS = [
  {
    key: 'enable_testimonials_banner',
    name: 'Bannière témoignages',
    description: 'Affiche une bannière spéciale quand les témoignages sont actifs.',
    enabled: true,
  },
  {
    key: 'maintenance_mode',
    name: 'Maintenance Mode',
    description: 'Active le mode maintenance pour restreindre l’accès (hors admin).',
    enabled: false,
  },
];

async function seed() {
  assertSeedAllowed(process.env, process.argv);

  const reset = process.argv.includes('--reset');
  const uri = process.env.MONGO_URI;
  await mongoose.connect(uri);
  console.log('[Seed] Connecté à MongoDB');

  if (reset) {
    await User.deleteMany({});
    await RefreshToken.deleteMany({});
    await EmailToken.deleteMany({});
    await Trip.deleteMany({});
    await Testimonial.deleteMany({});
    await FeatureFlag.deleteMany({});
    console.log('[Seed] Collections vidées');
  }

  let users;
  const userCount = await User.countDocuments();
  if (userCount === 0) {
    const coreUsers = await buildCoreUsers();
    const factoryUsers = await buildVoyageurs(VOYAGEUR_COUNT);
    users = await User.insertMany([...coreUsers, ...factoryUsers]);
    console.log(`[Seed] ${users.length} utilisateurs insérés (${coreUsers.length} comptes fixes + ${factoryUsers.length} voyageurs générés)`);
  } else {
    users = await User.find();
    console.log(`[Seed] ${users.length} utilisateurs déjà présents — skip utilisateurs`);
  }

  if (await Trip.countDocuments({ owner: { $exists: true } }) === 0) {
    const trips = await Trip.insertMany(buildTrips(users.filter((user) => user.role === 'Voyageur')));
    console.log(`[Seed] ${trips.length} voyages personnels insérés`);
  }

  const testimonialCount = await Testimonial.countDocuments();
  if (testimonialCount === 0) {
    await Testimonial.insertMany([
      { author_name: 'Alex Fontaine', author_initials: 'AF', author_color: 'emerald', quote_title: 'Super expérience !', quote_body: "J'ai rencontré des personnes incroyables. Le programme était clair et l'ambiance au top.", subtitle: 'Alex • Voyage en solo' },
      { author_name: 'Maya Koulibaly', author_initials: 'MK', author_color: 'sky', quote_title: 'On a créé des souvenirs.', quote_body: 'De la rando aux soirées, tout était pensé pour faciliter les rencontres. Je recommande vraiment !', subtitle: 'Maya • Croisière & culture' },
      { author_name: 'Thomas Renard', author_initials: 'TR', author_color: 'amber', quote_title: 'Une découverte totale.', quote_body: "Le Japon était sur ma liste depuis des années, mais je n'aurais jamais osé y aller seul. Merci SoloWithPeace !", subtitle: 'Thomas • Japon culturel' },
      { author_name: 'Sara Petit', author_initials: 'SP', author_color: 'rose', quote_title: "Je reviens l'année prochaine !", quote_body: "L'organisation était parfaite, le groupe sympa. Bali était magique. Une retraite dont j'avais besoin.", subtitle: 'Sara • Retraite à Bali' },
    ]);
    console.log('[Seed] Témoignages insérés');
  }

  for (const flag of FEATURE_FLAGS) {
    await FeatureFlag.updateOne(
      { key: flag.key },
      { $setOnInsert: flag },
      { upsert: true }
    );
  }
  console.log(`[Seed] ${FEATURE_FLAGS.length} feature flags assurés`);

  await mongoose.disconnect();
  console.log('[Seed] Terminé avec succès');
  process.exit(0);
}

seed().catch((err) => {
  console.error('[Seed] Erreur:', err);
  process.exit(1);
});
