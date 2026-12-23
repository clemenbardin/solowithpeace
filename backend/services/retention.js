const logger = require('../lib/logger');
const Report = require('../models/Report');

const DAY_MS = 24 * 60 * 60 * 1000;

// CDC §8.3 : signalements conservés 12 mois, puis anonymisés pour les statistiques.
// Voyages, contacts et messages expirent seuls, par les index TTL de MongoDB.
async function anonymizeOldReports(now = new Date()) {
  const limit = new Date(now);
  limit.setUTCFullYear(limit.getUTCFullYear() - 1);
  const { modifiedCount } = await Report.updateMany(
    { createdAt: { $lt: limit }, anonymizedAt: null },
    { $unset: { author: 1, target: 1, matching: 1, details: 1, evidence: 1, decidedBy: 1 }, $set: { anonymizedAt: now } }
  );
  return modifiedCount;
}

// Aussi au démarrage : un hébergement qui s'endort peut ne jamais atteindre 24 h de marche.
function startRetention() {
  const run = () => anonymizeOldReports()
    .then((count) => count && logger.info('Signalements anonymisés', { count }))
    .catch((err) => logger.error('Anonymisation impossible', { err }));
  run();
  return setInterval(run, DAY_MS).unref();
}

module.exports = { anonymizeOldReports, startRetention };
