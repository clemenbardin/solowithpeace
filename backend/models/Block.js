const mongoose = require('mongoose');

// Un blocage vaut dans les deux sens : une seule entrée par paire, identifiants triés (CDC §8.3.1).
const blockSchema = new mongoose.Schema({
  userA:     { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  userB:     { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  blockedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }, // jamais montré à l'autre membre
}, { timestamps: { createdAt: true, updatedAt: false } });

blockSchema.index({ userA: 1, userB: 1 }, { unique: true });
blockSchema.index({ userB: 1 });

module.exports = mongoose.model('Block', blockSchema);
