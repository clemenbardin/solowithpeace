require('dotenv').config();
const mongoose = require('mongoose');

const User = require('../models/User');
const RefreshToken = require('../models/RefreshToken');
const EmailToken = require('../models/EmailToken');
const Trip = require('../models/Trip');
const TripQuota = require('../models/TripQuota');
const ContactAttempt = require('../models/ContactAttempt');
const Matching = require('../models/Matching');
const Message = require('../models/Message');
const Block = require('../models/Block');
const Report = require('../models/Report');
const FeatureFlag = require('../models/FeatureFlag');
const assertSeedAllowed = require('./assertSeedAllowed');
const { VOYAGEUR_COUNT, buildCoreUsers, buildVoyageurs } = require('./factories/userFactory');
const { buildTrips } = require('./factories/tripFactory');

const FEATURE_FLAGS = [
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
    await TripQuota.deleteMany({});
    await ContactAttempt.deleteMany({});
    await Message.deleteMany({});
    await Matching.deleteMany({});
    await Block.deleteMany({});
    await Report.deleteMany({});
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
