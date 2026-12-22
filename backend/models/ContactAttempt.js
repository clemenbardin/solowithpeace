const mongoose = require('mongoose');

const RETENTION_SECONDS = 7 * 24 * 60 * 60;

// Trace d'une demande envoyée. Elle survit à la suppression du voyage, sinon le supprimer
// et le recréer permettrait de relancer la même personne sans limite.
const contactAttemptSchema = new mongoose.Schema({
  requester: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  createdAt: { type: Date, default: Date.now },
});

contactAttemptSchema.index({ requester: 1, recipient: 1 }, { unique: true });
contactAttemptSchema.index({ createdAt: 1 }, { expireAfterSeconds: RETENTION_SECONDS });

module.exports = mongoose.model('ContactAttempt', contactAttemptSchema);
