const crypto = require('crypto');
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');

const digest = (value) => crypto.createHash('sha256').update(value).digest();

// Toutes les requêtes du navigateur passent par le proxy Next.js et arrivent donc de la même IP.
// Le proxy transmet l'IP du visiteur ; elle n'est crue que s'il prouve son identité avec PROXY_SECRET.
function clientIp(req) {
  const secret = process.env.PROXY_SECRET;
  const forwarded = req.get('x-client-ip');
  if (secret && forwarded && crypto.timingSafeEqual(digest(req.get('x-proxy-secret') || ''), digest(secret))) {
    return forwarded;
  }
  return req.ip;
}

const limiter = (limit) => rateLimit({
  windowMs: 60_000,
  limit,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) => ipKeyGenerator(clientIp(req)),
  handler: (req, res) => res.status(429).json({
    code: 'RATE_LIMITED',
    message: 'Trop de requêtes. Réessayez dans une minute.',
  }),
});

module.exports = {
  apiLimiter: limiter(Number(process.env.API_RATE_LIMIT) || 100),
  authLimiter: limiter(Number(process.env.AUTH_RATE_LIMIT) || 10),
};
