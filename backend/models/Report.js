const mongoose = require('mongoose');
const { REPORT_REASONS } = require('../constants/moderation');

const reportSchema = new mongoose.Schema({
  author:   { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  target:   { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  matching: { type: mongoose.Schema.Types.ObjectId, ref: 'Matching' }, // absent si le signalement part d'une suggestion
  reason:   { type: String, enum: REPORT_REASONS, required: true },
  details:  { type: String },
  status:   { type: String, enum: ['pending', 'resolved', 'dismissed'], default: 'pending' },
}, { timestamps: true });

reportSchema.index({ status: 1, createdAt: 1 }); // file de modération, du plus ancien au plus récent
reportSchema.index({ author: 1, createdAt: 1 });
reportSchema.index({ target: 1 });

module.exports = mongoose.model('Report', reportSchema);
