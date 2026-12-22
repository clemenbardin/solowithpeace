const mongoose = require('mongoose');

const RETENTION_SECONDS = 7 * 24 * 60 * 60;

// Dates déjà essayées par un membre dans une ville. Déplacer son séjour jour après jour permettrait
// sinon de déduire, d'après les suggestions, quand une autre personne est sur place.
const tripWindowSchema = new mongoose.Schema({
  owner:     { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  cityKey:   { type: String, required: true },
  startDate: { type: Date, required: true },
  endDate:   { type: Date, required: true },
  createdAt: { type: Date, default: Date.now },
});

tripWindowSchema.index({ owner: 1, cityKey: 1, startDate: 1, endDate: 1 }, { unique: true });
tripWindowSchema.index({ createdAt: 1 }, { expireAfterSeconds: RETENTION_SECONDS });

module.exports = mongoose.model('TripWindow', tripWindowSchema);
