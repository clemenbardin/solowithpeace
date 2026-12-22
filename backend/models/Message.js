const mongoose = require('mongoose');

const RETENTION_SECONDS = 30 * 24 * 60 * 60;

// Un document par message, dans la collection « conversations » du CDC.
const messageSchema = new mongoose.Schema({
  matching: { type: mongoose.Schema.Types.ObjectId, ref: 'Matching', required: true },
  sender:   { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  body:     { type: String, required: true }, // chiffré, voir lib/messageCipher.js
  clientId: { type: String, required: true }, // choisi par le navigateur : un renvoi ne crée pas de doublon
  readAt:   { type: Date, default: null },
  endDate:  { type: Date, required: true }, // fin du séjour commun, copiée du matching pour la suppression automatique
}, { timestamps: { createdAt: true, updatedAt: false }, collection: 'conversations' });

messageSchema.index({ matching: 1, _id: -1 });
messageSchema.index({ matching: 1, sender: 1, clientId: 1 }, { unique: true });
messageSchema.index({ endDate: 1 }, { expireAfterSeconds: RETENTION_SECONDS });

module.exports = mongoose.model('Message', messageSchema);
