const mongoose = require('mongoose');
const { REPORT_REASONS, DECISIONS } = require('../constants/moderation');

// `author`, `target` et les textes disparaissent quand le compte est supprimé ou après 12 mois.
const reportSchema = new mongoose.Schema({
  author:   { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  target:   { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  matching: { type: mongoose.Schema.Types.ObjectId, ref: 'Matching' }, // absent si le signalement part d'une suggestion
  reason:   { type: String, enum: REPORT_REASONS, required: true },
  priority: { type: Boolean, default: false },
  details:  { type: String },
  // Copie des derniers messages, toujours chiffrés : supprimer le voyage n'efface pas la preuve.
  evidence: [{ _id: false, sender: mongoose.Schema.Types.ObjectId, body: String, createdAt: Date }],
  status:   { type: String, enum: ['pending', 'resolved', 'dismissed'], default: 'pending' },
  decision: { type: String, enum: DECISIONS },
  decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  decidedAt: { type: Date },
  anonymizedAt: { type: Date },
}, { timestamps: true });

reportSchema.index({ status: 1, priority: -1, createdAt: 1 }); // file de modération
reportSchema.index({ author: 1, createdAt: 1 });
reportSchema.index({ target: 1 });

module.exports = mongoose.model('Report', reportSchema);
