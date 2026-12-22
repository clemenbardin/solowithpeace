const mongoose = require('mongoose');

const RETENTION_SECONDS = 30 * 24 * 60 * 60;

// Les anciens voyages de groupe de cette collection n'ont pas d'« owner » : aucune requête ne les renvoie.
const tripSchema = new mongoose.Schema({
  owner:          { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  destination:    { type: String, required: true },
  destinationKey: { type: String, required: true },
  startDate:      { type: Date, required: true },
  endDate:        { type: Date, required: true },
}, { timestamps: true });

tripSchema.index({ destinationKey: 1, startDate: 1, endDate: 1 });
// RGPD (CDC §8.3) : MongoDB supprime le voyage 30 jours après sa fin.
tripSchema.index({ endDate: 1 }, { expireAfterSeconds: RETENTION_SECONDS });

module.exports = mongoose.model('Trip', tripSchema);
