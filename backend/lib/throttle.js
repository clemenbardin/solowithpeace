// Limite par clé et par fenêtre de temps, pour les événements Socket.IO (express-rate-limit ne couvre que HTTP).
function createThrottle(limit, windowMs = 60_000) {
  const counters = new Map();
  let nextPurge = 0;

  return function allow(key) {
    const now = Date.now();
    if (now >= nextPurge) {
      counters.forEach(({ resetAt }, id) => resetAt <= now && counters.delete(id));
      nextPurge = now + windowMs;
    }
    const current = counters.get(key);
    const counter = current && current.resetAt > now ? current : { count: 0, resetAt: now + windowMs };
    counter.count += 1;
    counters.set(key, counter);
    return counter.count <= limit;
  };
}

module.exports = { createThrottle };
