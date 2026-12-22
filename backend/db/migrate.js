require('dotenv').config();
const mongoose = require('mongoose');

const User = require('../models/User');
const RefreshToken = require('../models/RefreshToken');
const EmailToken = require('../models/EmailToken');
const Trip = require('../models/Trip');
const Activity = require('../models/Activity');
const Testimonial = require('../models/Testimonial');
const FeatureFlag = require('../models/FeatureFlag');

const FEATURE_FLAGS = [
  {
    key: 'show_exclusive_trips',
    name: 'Offres exclusives',
    description: 'Présente une section de voyages exclusifs sur l’accueil et le dashboard.',
    enabled: false,
  },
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

async function ensureIndexes() {
  const models = [User, RefreshToken, EmailToken, Trip, Activity, Testimonial, FeatureFlag];
  for (const model of models) {
    await model.syncIndexes();
    console.log(`[Migrate] Index synchronisés : ${model.collection.name}`);
  }
}

async function ensureFeatureFlags() {
  for (const flag of FEATURE_FLAGS) {
    await FeatureFlag.updateOne(
      { key: flag.key },
      { $setOnInsert: flag },
      { upsert: true }
    );
  }
  console.log(`[Migrate] ${FEATURE_FLAGS.length} feature flags assurés`);
}

async function migrate() {
  const uri = process.env.MONGO_URI;
  if (!uri || !/^mongodb(\+srv)?:\/\//.test(uri)) {
    throw new Error('MONGO_URI invalide — attendu mongodb:// ou mongodb+srv://');
  }

  await mongoose.connect(uri);
  console.log('[Migrate] Connecté à MongoDB');

  await ensureIndexes();
  await ensureFeatureFlags();

  await mongoose.disconnect();
  console.log('[Migrate] Terminé');
  process.exit(0);
}

migrate().catch((err) => {
  console.error('[Migrate] Erreur:', err);
  process.exit(1);
});
