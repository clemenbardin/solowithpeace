// Donne le rôle Admin à un compte existant : npm run make-admin -- adresse@exemple.fr
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');

async function promote(email) {
  if (!email) {throw new Error('Usage : npm run make-admin -- adresse@exemple.fr');}
  await mongoose.connect(process.env.MONGO_URI);
  // Adresse confirmée exigée : sinon n'importe qui aurait pu créer ce compte à votre place.
  const { matchedCount } = await User.updateOne({ email: email.toLowerCase(), emailVerifiedAt: { $ne: null } }, { $set: { role: 'Admin' } });
  if (!matchedCount) {throw new Error('Aucun compte avec cette adresse confirmée');}
  console.log('[Admin] Rôle attribué');
}

promote(process.argv[2])
  .catch((err) => { console.error('[Admin]', err.message); process.exitCode = 1; })
  .finally(() => mongoose.disconnect());
