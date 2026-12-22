const mongoose = require('mongoose');

const RETENTION_SECONDS = 7 * 24 * 60 * 60;

// Dates déjà essayées par un membre dans une ville. Déplacer son séjour jour après jour permettrait
// sinon de déduire, d'après les suggestions, quand une autre personne est sur place.
// Un seul document par membre et par ville : la limite se vérifie et s'applique en une opération.
const tripQuotaSchema = new mongoose.Schema({
  owner:     { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  cityKey:   { type: String, required: true },
  windows:   [{ _id: false, key: String, at: Date }],
  updatedAt: { type: Date, required: true },
});

tripQuotaSchema.index({ owner: 1, cityKey: 1 }, { unique: true });
tripQuotaSchema.index({ updatedAt: 1 }, { expireAfterSeconds: RETENTION_SECONDS });

const TripQuota = mongoose.model('TripQuota', tripQuotaSchema);
TripQuota.RETENTION_SECONDS = RETENTION_SECONDS;

module.exports = TripQuota;
