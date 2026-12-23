const express = require('express');
const bcrypt = require('bcryptjs');
const { OAuth2Client } = require('google-auth-library');
const User = require('../models/User');
const FeatureFlag = require('../models/FeatureFlag');
const schemas = require('../schemas');
const sessions = require('../services/sessions');
const { sendEmailToken, consumeEmailToken } = require('../services/emailTokens');
const { assertActive } = require('../services/accounts');
const { buildInitials, ownProfile } = require('../services/profile');
const { signAccessToken, verifyToken } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimit');
const validate = require('../middleware/validate');
const logger = require('../lib/logger');
const { ApiError } = require('../lib/errors');
const { CONSENT_VERSION } = require('../constants/profile');
const { authSuccessTotal } = require('../metrics');

// Le message complet de la bibliothèque contient le token ou le profil : seul son début connu est journalisé.
const GOOGLE_ERRORS = ['Token used too late', 'Token used too early', 'Wrong recipient', 'Wrong number of segments', 'Invalid token signature', 'Invalid issuer'];

const router = express.Router();

const BCRYPT_ROUNDS = 12;
// Comparé quand le compte n'existe pas, pour que le temps de réponse ne le révèle pas.
const DUMMY_HASH = bcrypt.hashSync('compte-inexistant', BCRYPT_ROUNDS);
const GOOGLE_ISSUERS = ['accounts.google.com', 'https://accounts.google.com'];

async function assertNotInMaintenance(user) {
  if (user.role === 'Admin') {return;}
  if (await FeatureFlag.exists({ key: 'maintenance_mode', enabled: true })) {
    throw new ApiError(503, 'MAINTENANCE', 'Le site est actuellement en maintenance. Veuillez réessayer plus tard.');
  }
}

const sessionBody = (user) => ({ token: signAccessToken(user), user: ownProfile(user) });

async function createUser(data) {
  try {
    return await User.create({
      ...data,
      role: 'Voyageur',
      avatar_initials: buildInitials(data.name),
      consents: [{ version: CONSENT_VERSION }],
    });
  } catch (err) {
    if (err.code === 11000) {throw new ApiError(409, 'EMAIL_TAKEN', 'Cet email est déjà utilisé');}
    throw err;
  }
}

router.post('/register', authLimiter, validate(schemas.register), async (req, res) => {
  const { email, password, name } = req.valid.body;
  if (await User.exists({ email })) {
    throw new ApiError(409, 'EMAIL_TAKEN', 'Cet email est déjà utilisé');
  }
  const user = await createUser({
    email, name, authProvider: 'local', password: await bcrypt.hash(password, BCRYPT_ROUNDS),
  });
  await sendEmailToken(user, 'verify');
  await sessions.issue(res, user._id);
  res.status(201).json(sessionBody(user));
});

router.post('/login', authLimiter, validate(schemas.login), async (req, res) => {
  const { email, password } = req.valid.body;
  const user = await User.findOne({ email });
  const isValid = await bcrypt.compare(password, user?.password || DUMMY_HASH);
  if (!user?.password || !isValid) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email ou mot de passe incorrect');
  }
  assertActive(user);
  await assertNotInMaintenance(user);
  await sessions.issue(res, user._id);
  authSuccessTotal.inc();
  res.json(sessionBody(user));
});

async function verifyGoogleToken(idToken) {
  const audience = process.env.GOOGLE_CLIENT_ID;
  if (!audience) {throw new ApiError(503, 'GOOGLE_NOT_CONFIGURED', 'Authentification Google non configurée');}

  let claims;
  try {
    claims = (await new OAuth2Client(audience).verifyIdToken({ idToken, audience })).getPayload();
  } catch (err) {
    logger.warn('Token Google refusé', { reason: GOOGLE_ERRORS.find((reason) => err.message.startsWith(reason)) ?? 'autre' });
  }
  if (!claims?.sub || !claims.email || !GOOGLE_ISSUERS.includes(claims.iss)) {
    throw new ApiError(401, 'GOOGLE_TOKEN_INVALID', 'Token Google invalide ou expiré');
  }
  if (claims.email_verified !== true) {
    throw new ApiError(401, 'GOOGLE_EMAIL_UNVERIFIED', 'Email Google non vérifié');
  }
  return { ...claims, email: claims.email.toLowerCase().trim() };
}

// Google ne garantit la propriété de l'adresse que pour Gmail et les domaines Workspace (hd).
async function linkGoogleAccount(user, claims) {
  const isAuthoritative = claims.email.endsWith('@gmail.com') || Boolean(claims.hd);
  if (user.googleId || user.role === 'Admin' || !isAuthoritative) {
    throw new ApiError(409, 'ACCOUNT_EXISTS', 'Un compte existe déjà avec cet email. Connectez-vous avec votre mot de passe.');
  }
  if (!user.emailVerifiedAt) {
    // Le mot de passe a pu être choisi par quelqu'un qui ne possède pas l'adresse : il est retiré.
    user.password = undefined;
    user.authProvider = 'google';
    user.emailVerifiedAt = new Date();
    await sessions.revokeAll(user._id);
  }
  user.googleId = claims.sub;
  await user.save();
}

router.post('/google', authLimiter, validate(schemas.google), async (req, res) => {
  const claims = await verifyGoogleToken(req.valid.body.idToken);

  let user = await User.findOne({ googleId: claims.sub });
  if (!user) {
    user = await User.findOne({ email: claims.email });
    if (user) {
      await linkGoogleAccount(user, claims);
    } else {
      if (!req.valid.body.consent) {
        throw new ApiError(422, 'CONSENT_REQUIRED', 'Aucun compte avec cette adresse. Créez-en un depuis la page d’inscription.');
      }
      user = await createUser({
        email: claims.email,
        name: claims.name?.trim() || claims.email.split('@')[0],
        googleId: claims.sub,
        authProvider: 'google',
        emailVerifiedAt: new Date(),
      });
    }
  }

  assertActive(user);
  await assertNotInMaintenance(user);
  await sessions.issue(res, user._id);
  authSuccessTotal.inc();
  res.json(sessionBody(user));
});

// Pas d'authLimiter ici : appelé à chaque chargement de page, avec un token de 256 bits impossible à deviner.
router.post('/refresh', async (req, res) => {
  const token = sessions.readCookie(req);
  if (!token) {return res.status(204).end();} // visiteur anonyme : rien à restaurer

  const session = await sessions.consume(token);
  const user = session && await User.findById(session.user);
  if (!user) {
    sessions.clear(res);
    throw new ApiError(401, 'SESSION_EXPIRED', 'Session expirée, reconnectez-vous');
  }
  assertActive(user);
  await sessions.issue(res, user._id, session.family);
  await assertNotInMaintenance(user);
  res.json(sessionBody(user));
});

router.post('/logout', async (req, res) => {
  await sessions.end(req, res);
  res.status(204).end();
});

router.post('/forgot-password', authLimiter, validate(schemas.forgotPassword), async (req, res) => {
  const user = await User.findOne({ email: req.valid.body.email });
  if (user) {await sendEmailToken(user, 'reset');}
  res.status(202).json({ message: 'Si un compte existe avec cet email, un lien vient d’être envoyé.' });
});

router.post('/reset-password', authLimiter, validate(schemas.resetPassword), async (req, res) => {
  const { token, password } = req.valid.body;
  const reset = await consumeEmailToken(token, 'reset');
  const user = reset && await User.findById(reset.user);
  if (!user) {throw new ApiError(400, 'LINK_INVALID', 'Ce lien est invalide ou a expiré');}

  user.password = await bcrypt.hash(password, BCRYPT_ROUNDS);
  user.emailVerifiedAt ??= new Date(); // le lien prouve la possession de l'adresse
  await user.save();
  await sessions.revokeAll(user._id);
  sessions.clear(res);
  res.status(204).end();
});

// La session est exigée : sinon, le propriétaire d'une adresse pourrait confirmer d'un clic
// un compte créé par quelqu'un d'autre, avec un mot de passe qu'il ne connaît pas.
router.post('/verify-email', authLimiter, verifyToken, validate(schemas.verifyEmail), async (req, res) => {
  const verification = await consumeEmailToken(req.valid.body.token, 'verify', { user: req.user.id });
  if (!verification) {throw new ApiError(400, 'LINK_INVALID', 'Ce lien est invalide ou a expiré');}
  await User.updateOne({ _id: verification.user }, { $set: { emailVerifiedAt: new Date() } });
  res.status(204).end();
});

router.post('/resend-verification', authLimiter, verifyToken, async (req, res) => {
  const user = await User.findById(req.user.id);
  if (user && !user.emailVerifiedAt) {await sendEmailToken(user, 'verify');}
  res.status(202).json({ message: 'Email de confirmation envoyé.' });
});

module.exports = router;
