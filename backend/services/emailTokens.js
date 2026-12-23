const EmailToken = require('../models/EmailToken');
const { createToken, hashToken } = require('../lib/tokens');
const logger = require('../lib/logger');
const mailer = require('./mailer');

const HOUR = 60 * 60 * 1000;
const TTL = { verify: 24 * HOUR, reset: HOUR };

async function sendEmailToken(user, purpose) {
  const token = createToken();
  await EmailToken.deleteMany({ user: user._id, purpose });
  await EmailToken.create({
    user: user._id, purpose, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + TTL[purpose]),
  });
  // Une panne du serveur d'email ne doit ni bloquer la requête ni révéler qu'un compte existe.
  const deliver = purpose === 'verify' ? mailer.sendVerification : mailer.sendPasswordReset;
  deliver(user, token).catch((err) => logger.error('Email non envoyé', { err }));
}

// Usage unique : le token est supprimé en même temps qu'il est lu.
const consumeEmailToken = (token, purpose, owner = {}) =>
  EmailToken.findOneAndDelete({ ...owner, tokenHash: hashToken(token), purpose, expiresAt: { $gt: new Date() } });

module.exports = { sendEmailToken, consumeEmailToken };
