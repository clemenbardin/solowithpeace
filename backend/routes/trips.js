const express = require('express');
const Trip = require('../models/Trip');
const { verifyToken, verifyAdmin } = require('../middleware/auth');
const { tripsJoinedTotal } = require('../metrics');

const router = express.Router();

const EDITABLE_FIELDS = ['title', 'description', 'destination', 'start_date', 'end_date', 'category', 'gradient', 'accommodation'];

function pickEditable(body) {
  return Object.fromEntries(EDITABLE_FIELDS.filter((key) => body[key] !== undefined).map((key) => [key, body[key]]));
}

const isValidTotal = (total) => Number.isInteger(total) && total > 0;

router.get('/', async (req, res) => {
  try {
    const { category, limit = 20 } = req.query;
    const filter = category ? { category } : {};
    const trips = await Trip.find(filter).sort({ createdAt: -1 }).limit(Number(limit));
    res.json(trips);
  } catch (err) {
    console.error('[trips GET /]', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const trip = await Trip.findById(req.params.id)
      .populate('created_by', 'name role avatar_initials')
      .populate('members.user', 'name role avatar_initials');
    if (!trip) {return res.status(404).json({ error: 'Voyage non trouvé' });}
    res.json(trip);
  } catch (err) {
    console.error('[trips GET /:id]', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

router.post('/:id/join', verifyToken, async (req, res) => {
  try {
    const trip = await Trip.findById(req.params.id);
    if (!trip) {return res.status(404).json({ error: 'Voyage non trouvé' });}
    if (trip.spots_left <= 0) {return res.status(400).json({ error: 'Plus de places disponibles' });}
    const alreadyMember = trip.members.some((member) => member.user.toString() === req.user.id);
    if (alreadyMember) {return res.status(400).json({ error: 'Vous avez déjà rejoint ce voyage' });}

    // Conditions répétées dans la requête : deux inscriptions simultanées ne peuvent pas prendre la même place.
    const updatedTrip = await Trip.findOneAndUpdate(
      { _id: trip._id, spots_left: { $gt: 0 }, 'members.user': { $ne: req.user.id } },
      {
        $push: { members: { user: req.user.id } },
        $inc: { spots_left: -1 },
      },
      { new: true }
    ).populate('members.user', 'name role avatar_initials');
    if (!updatedTrip) {return res.status(409).json({ error: 'Inscription impossible, veuillez réessayer' });}
    tripsJoinedTotal.inc();
    res.json({ message: 'Inscription confirmée', trip: updatedTrip });
  } catch (err) {
    console.error('[trips POST /:id/join]', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// Admin: create a trip
router.post('/', verifyAdmin, async (req, res) => {
  try {
    const data = req.body || {};
    if (!data.title || !data.destination) {
      return res.status(400).json({ error: 'title et destination requis' });
    }
    const spots_total = data.spots_total ? Number(data.spots_total) : 8;
    if (!isValidTotal(spots_total)) {
      return res.status(400).json({ error: 'spots_total doit être un entier positif' });
    }
    const trip = await Trip.create({ ...pickEditable(data), spots_total, spots_left: spots_total, created_by: req.user.id });
    res.status(201).json(trip);
  } catch (err) {
    console.error('[trips POST /]', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// Admin: update a trip
router.put('/:id', verifyAdmin, async (req, res) => {
  try {
    const body = req.body || {};
    const updates = pickEditable(body);
    const existing = await Trip.findById(req.params.id);
    if (!existing) { return res.status(404).json({ error: 'Voyage non trouvé' }); }

    const filter = { _id: existing._id };
    if (body.spots_total !== undefined) {
      const memberCount = existing.members.length;
      const spots_total = Number(body.spots_total);
      if (!isValidTotal(spots_total) || spots_total < memberCount) {
        return res.status(400).json({ error: `spots_total doit être un entier positif, au moins égal au nombre d'inscrits (${memberCount})` });
      }
      updates.spots_total = spots_total;
      updates.spots_left = spots_total - memberCount;
      filter.members = { $size: memberCount }; // échoue si quelqu'un s'inscrit entre-temps
    }
    const trip = await Trip.findOneAndUpdate(filter, { $set: updates }, { new: true, runValidators: true });
    if (!trip) { return res.status(409).json({ error: 'Le voyage a changé entre-temps, veuillez réessayer' }); }
    res.json(trip);
  } catch (err) {
    console.error('[trips PUT /:id]', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// Admin: delete a trip
router.delete('/:id', verifyAdmin, async (req, res) => {
  try {
    const trip = await Trip.findByIdAndDelete(req.params.id);
    if (!trip) { return res.status(404).json({ error: 'Voyage non trouvé' }); }
    res.json({ message: 'Voyage supprimé' });
  } catch (err) {
    console.error('[trips DELETE /:id]', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

module.exports = router;