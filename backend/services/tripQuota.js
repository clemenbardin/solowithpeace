const TripQuota = require('../models/TripQuota');
const { toDay } = require('../lib/dates');
const { ApiError } = require('../lib/errors');

const MAX_WINDOWS_PER_CITY = 4; // sur 7 jours

async function reserveWindow(owner, { destination, destinationKey: cityKey, startDate, endDate }) {
  const key = `${toDay(startDate)}:${toDay(endDate)}`;
  const now = new Date();
  const expired = new Date(now - TripQuota.RETENTION_SECONDS * 1000);
  await TripQuota.updateOne({ owner, cityKey }, { $pull: { windows: { at: { $lte: expired } } } });

  // Deux essais : lors du tout premier voyage, deux envois simultanés peuvent créer le document en même temps.
  for (let attempt = 0; attempt < 2; attempt++) {
    if (await TripQuota.exists({ owner, cityKey, 'windows.key': key })) {return;} // dates déjà acceptées
    try {
      await TripQuota.updateOne(
        { owner, cityKey, 'windows.key': { $ne: key }, [`windows.${MAX_WINDOWS_PER_CITY - 1}`]: { $exists: false } },
        { $push: { windows: { key, at: now } }, $set: { updatedAt: now } },
        { upsert: true }
      );
      return;
    } catch (err) {
      // Le document existe mais ne remplit pas les conditions : limite atteinte, ou envoi simultané.
      if (err.code !== 11000) {throw err;}
    }
  }
  if (await TripQuota.exists({ owner, cityKey, 'windows.key': key })) {return;}
  throw new ApiError(429, 'TOO_MANY_CHANGES', `Vous avez changé plusieurs fois de dates à ${destination}. Réessayez dans quelques jours.`);
}

module.exports = { reserveWindow };
