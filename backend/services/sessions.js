const crypto = require('crypto');
const RefreshToken = require('../models/RefreshToken');
const { createToken, hashToken } = require('../lib/tokens');

const COOKIE_NAME = 'swp_refresh';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
// Deux onglets peuvent présenter le même token au même instant : ce n'est pas un vol.
const REUSE_GRACE_MS = 10_000;

const cookieOptions = () => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/api/auth',
});

function readCookie(req) {
  const pair = (req.headers.cookie || '').split(/;\s*/).find((part) => part.startsWith(`${COOKIE_NAME}=`));
  return pair?.slice(COOKIE_NAME.length + 1);
}

async function issue(res, userId, family = crypto.randomUUID()) {
  const token = createToken();
  await RefreshToken.create({
    user: userId, family, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + SESSION_TTL_MS),
  });
  res.cookie(COOKIE_NAME, token, { ...cookieOptions(), maxAge: SESSION_TTL_MS });
}

// Consomme le token présenté. Renvoie la session, ou null s'il est inconnu, expiré ou rejoué.
async function consume(token) {
  const tokenHash = hashToken(token);
  const now = new Date();
  const fresh = await RefreshToken.findOneAndUpdate(
    { tokenHash, usedAt: null, expiresAt: { $gt: now } },
    { $set: { usedAt: now } }
  );
  if (fresh) {return fresh;}

  const used = await RefreshToken.findOne({ tokenHash, usedAt: { $ne: null } });
  if (!used) {return null;}
  if (now - used.usedAt <= REUSE_GRACE_MS) {return used;}
  await RefreshToken.deleteMany({ family: used.family }); // rejeu : la session est peut-être volée
  return null;
}

async function end(req, res) {
  const token = readCookie(req);
  if (token) {
    const session = await RefreshToken.findOne({ tokenHash: hashToken(token) });
    if (session) {await RefreshToken.deleteMany({ family: session.family });}
  }
  clear(res);
}

const clear = (res) => res.clearCookie(COOKIE_NAME, cookieOptions());
const revokeAll = (userId) => RefreshToken.deleteMany({ user: userId });

module.exports = { readCookie, issue, consume, end, clear, revokeAll };
