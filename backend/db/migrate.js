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

const FEATURE_FLAGS = [
  {
    key: 'maintenance_mode',
    name: 'Maintenance Mode',
    description: 'Active le mode maintenance pour restreindre l’accès (hors admin).',
    enabled: false,
  },
];

async function ensureIndexes() {
  const models = [User, RefreshToken, EmailToken, Trip, TripQuota, ContactAttempt, Matching, Message, Block, Report, FeatureFlag];
  for (const model of models) {
    await model.syncIndexes();
    console.log(`[Migrate] Index synchronisés : ${model.collection.name}`);
  }
}

async function ensureFeatureFlags() {
  // Fonctionnalités retirées : voyages de groupe et témoignages
  await FeatureFlag.deleteMany({ key: { $in: ['show_exclusive_trips', 'enable_testimonials_banner'] } });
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
