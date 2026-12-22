const mongoose = require('mongoose');

const refreshTokenSchema = new mongoose.Schema({
  user:      { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  tokenHash: { type: String, required: true, unique: true },
  family:    { type: String, required: true, index: true }, // une famille = une connexion sur un appareil
  usedAt:    { type: Date },
  expiresAt: { type: Date, required: true, expires: 0 },
});

module.exports = mongoose.model('RefreshToken', refreshTokenSchema);
