const mongoose = require('mongoose');

const RETENTION_SECONDS = 30 * 24 * 60 * 60;

// Créé à la demande de contact ; les suggestions, elles, sont calculées à la volée.
const matchingSchema = new mongoose.Schema({
  key:           { type: String, required: true, unique: true }, // identique quel que soit celui qui demande
  requester:     { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  recipient:     { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  requesterTrip: { type: mongoose.Schema.Types.ObjectId, ref: 'Trip', required: true },
  recipientTrip: { type: mongoose.Schema.Types.ObjectId, ref: 'Trip' }, // absent si le destinataire est un local
  recipientStart: { type: Date }, // séjour du destinataire lors de la demande : se réduit, ne s'élargit jamais
  recipientEnd:  { type: Date },
  city:          { type: String, required: true },
  startDate:     { type: Date, required: true },
  endDate:       { type: Date, required: true },
  score:         { type: Number, required: true },
  status:        { type: String, enum: ['pending', 'accepted', 'declined'], default: 'pending' },
  respondedAt:   { type: Date },
}, { timestamps: true });

matchingSchema.index({ requester: 1, status: 1 });
matchingSchema.index({ recipient: 1, status: 1 });
matchingSchema.index({ requesterTrip: 1 });
matchingSchema.index({ recipientTrip: 1 });
matchingSchema.index({ endDate: 1 }, { expireAfterSeconds: RETENTION_SECONDS });

module.exports = mongoose.model('Matching', matchingSchema);
