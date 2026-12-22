const request = require('supertest');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');

jest.mock('../services/mailer', () => ({
  sendVerification: jest.fn().mockResolvedValue(),
  sendPasswordReset: jest.fn().mockResolvedValue(),
}));

const app = require('../app');
const mailer = require('../services/mailer');
const User = require('../models/User');
const RefreshToken = require('../models/RefreshToken');
const EmailToken = require('../models/EmailToken');
const FeatureFlag = require('../models/FeatureFlag');

const post = (path, body, cookie) => {
  const req = request(app).post(`/api/auth/${path}`);
  if (cookie) {req.set('Cookie', cookie);}
  return req.send(body);
};
const cookieOf = (res) => res.headers['set-cookie']?.[0].split(';')[0];
const NEW_USER = { email: 'lea@test.com', password: 'motdepasse1', name: 'Léa Martin', consent: true };
const USER = { email: 'user@user.com', password: 'user123' };
const setMaintenance = (enabled) => FeatureFlag.updateOne({ key: 'maintenance_mode' }, { enabled });

beforeEach(() => jest.clearAllMocks());

describe('POST /register', () => {
  it('crée le compte, ouvre une session et envoie l’email de confirmation', async () => {
    const res = await post('register', { ...NEW_USER, email: ' LEA@test.com ' });

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({
      email: 'lea@test.com', role: 'Voyageur', emailVerified: false, onboardingCompleted: false, hasConsented: true,
    });
    expect(res.body.user.password).toBeUndefined();
    const { exp, iat } = jwt.decode(res.body.token);
    expect(exp - iat).toBe(15 * 60);
    expect(res.headers['set-cookie'][0]).toMatch(/^swp_refresh=.+Max-Age=604800; Path=\/api\/auth;.*HttpOnly; SameSite=Lax$/);
    expect(mailer.sendVerification).toHaveBeenCalledTimes(1);
    expect((await User.findOne({ email: 'lea@test.com' })).password).toMatch(/^\$2[aby]\$12\$/);
  });

  it.each([
    ['nom manquant', { name: undefined }, 'name'],
    ['email invalide', { email: 'lea' }, 'email'],
    ['mot de passe court', { password: 'court' }, 'password'],
    ['mot de passe au-delà de 72 octets', { password: 'é'.repeat(40) }, 'password'],
    ['sans consentement', { consent: undefined }, 'consent'],
    ['objet au lieu d’une chaîne', { email: { $gt: '' } }, 'email'],
  ])('refuse : %s', async (_label, change, field) => {
    const res = await post('register', { ...NEW_USER, ...change });
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ code: 'VALIDATION_ERROR', message: expect.any(String) });
    expect(res.body.details[0].field).toBe(field);
  });

  it('refuse un email déjà pris, même en cas d’inscriptions simultanées', async () => {
    const results = await Promise.all([post('register', NEW_USER), post('register', NEW_USER)]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect((await post('register', NEW_USER)).body.code).toBe('EMAIL_TAKEN');
  });

  it('ne permet pas de choisir le rôle Admin', async () => {
    expect((await post('register', { ...NEW_USER, role: 'Admin' })).body.user.role).toBe('Voyageur');
  });

  it('renvoie une erreur propre sur un JSON illisible', async () => {
    const res = await request(app).post('/api/auth/register').set('Content-Type', 'application/json').send('{');
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_BODY');
  });
});

describe('POST /login', () => {
  it('connecte avec des identifiants valides', async () => {
    const res = await post('login', USER);
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(USER.email);
    expect(cookieOf(res)).toBeDefined();
  });

  it.each([
    [{ ...USER, password: 'mauvais' }, 401],
    [{ email: 'inconnu@test.com', password: 'motdepasse1' }, 401],
    [{ email: USER.email }, 400],
  ])('refuse %j', async (body, status) => {
    const res = await post('login', body);
    expect(res.status).toBe(status);
    expect(cookieOf(res)).toBeUndefined();
  });

  it('en maintenance, ne laisse entrer que les administrateurs', async () => {
    await setMaintenance(true);
    const res = await post('login', USER);
    expect(res.status).toBe(503);
    expect(cookieOf(res)).toBeUndefined();
    expect((await post('login', { email: 'admin@admin.com', password: 'admin' })).status).toBe(200);
  });
});

describe('Session', () => {
  let cookie;
  beforeEach(async () => { cookie = cookieOf(await post('login', USER)); });

  const ageUsedTokens = () => RefreshToken.updateMany({ usedAt: { $ne: null } }, { usedAt: new Date(Date.now() - 60_000) });

  it('renouvelle la session en changeant de token', async () => {
    const res = await post('refresh', undefined, cookie);
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(USER.email);
    expect(jwt.decode(res.body.token).role).toBe('Voyageur');
    expect(cookieOf(res)).not.toBe(cookie);
  });

  it('ne stocke jamais le token en clair', async () => {
    const stored = await RefreshToken.findOne();
    expect(cookie).not.toContain(stored.tokenHash);
  });

  it('répond 204 à un visiteur sans session', async () => {
    expect((await post('refresh')).status).toBe(204);
  });

  it('tolère deux onglets qui renouvellent en même temps', async () => {
    const results = await Promise.all([post('refresh', undefined, cookie), post('refresh', undefined, cookie)]);
    expect(results.map((r) => r.status)).toEqual([200, 200]);
  });

  it('coupe toute la session si un ancien token est rejoué', async () => {
    const current = cookieOf(await post('refresh', undefined, cookie));
    await ageUsedTokens();
    expect((await post('refresh', undefined, cookie)).status).toBe(401);
    expect((await post('refresh', undefined, current)).status).toBe(401);
  });

  it('refuse un token expiré, même avant son nettoyage par MongoDB', async () => {
    await RefreshToken.updateMany({}, { expiresAt: new Date(Date.now() - 1000) });
    expect((await post('refresh', undefined, cookie)).status).toBe(401);
  });

  it('refuse la session d’un compte supprimé', async () => {
    await User.deleteOne({ email: USER.email });
    expect((await post('refresh', undefined, cookie)).body.code).toBe('SESSION_EXPIRED');
  });

  it('bloque le renouvellement en maintenance sans perdre la session', async () => {
    await setMaintenance(true);
    const res = await post('refresh', undefined, cookie);
    expect(res.status).toBe(503);
    await setMaintenance(false);
    expect((await post('refresh', undefined, cookieOf(res))).status).toBe(200);
  });

  it('invalide la session côté serveur à la déconnexion, sans toucher aux autres appareils', async () => {
    const other = cookieOf(await post('login', USER));
    const res = await post('logout', undefined, cookie);
    expect(res.status).toBe(204);
    expect(res.headers['set-cookie'][0]).toMatch(/^swp_refresh=;/);
    expect((await post('refresh', undefined, cookie)).status).toBe(401);
    expect((await post('refresh', undefined, other)).status).toBe(200);
  });

  it('accepte une déconnexion sans session', async () => {
    expect((await post('logout')).status).toBe(204);
  });

  it('pose un cookie Secure en production', async () => {
    process.env.NODE_ENV = 'production';
    try {
      expect((await post('login', USER)).headers['set-cookie'][0]).toMatch(/; Secure/);
    } finally {
      process.env.NODE_ENV = 'test';
    }
  });
});

describe('Mot de passe oublié', () => {
  const requestReset = async (email = USER.email) => {
    const res = await post('forgot-password', { email });
    return { res, token: mailer.sendPasswordReset.mock.calls[0]?.[1] };
  };

  it('répond la même chose que le compte existe ou non', async () => {
    const known = await requestReset();
    const unknown = await post('forgot-password', { email: 'inconnu@test.com' });
    expect(known.res.status).toBe(202);
    expect(unknown.status).toBe(202);
    expect(unknown.body).toEqual(known.res.body);
    expect(mailer.sendPasswordReset).toHaveBeenCalledTimes(1);
  });

  it('change le mot de passe, confirme l’email et ferme toutes les sessions', async () => {
    const cookie = cookieOf(await post('login', USER));
    const { token } = await requestReset();
    expect((await post('reset-password', { token, password: 'nouveau-mdp' })).status).toBe(204);

    expect((await post('refresh', undefined, cookie)).status).toBe(401);
    expect((await post('login', USER)).status).toBe(401);
    const login = await post('login', { ...USER, password: 'nouveau-mdp' });
    expect(login.body.user.emailVerified).toBe(true);
    // usage unique
    expect((await post('reset-password', { token, password: 'encore-un-mdp' })).body.code).toBe('LINK_INVALID');
  });

  it('refuse un lien expiré ou prévu pour un autre usage', async () => {
    const { token } = await requestReset();
    const { body } = await post('login', USER);
    const asVerify = await request(app).post('/api/auth/verify-email').set('Authorization', `Bearer ${body.token}`).send({ token });
    expect(asVerify.status).toBe(400);
    await EmailToken.updateMany({}, { expiresAt: new Date(Date.now() - 1000) });
    expect((await post('reset-password', { token, password: 'nouveau-mdp' })).status).toBe(400);
  });

  it('répond normalement si le serveur d’email est en panne', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    mailer.sendPasswordReset.mockRejectedValueOnce(new Error('SMTP injoignable'));
    expect((await requestReset()).res.status).toBe(202);
    console.error.mockRestore();
  });
});

describe('Confirmation de l’email', () => {
  it('confirme l’adresse avec le dernier lien envoyé', async () => {
    const { body } = await post('register', NEW_USER);
    const first = mailer.sendVerification.mock.calls[0][1];
    const resend = () => request(app).post('/api/auth/resend-verification').set('Authorization', `Bearer ${body.token}`);
    expect((await resend()).status).toBe(202);
    const second = mailer.sendVerification.mock.calls[1][1];

    const verify = (token, bearer) => request(app).post('/api/auth/verify-email').set('Authorization', `Bearer ${bearer}`).send({ token });
    const stranger = (await post('login', USER)).body.token;
    expect((await post('verify-email', { token: second })).status).toBe(401);
    expect((await verify(second, stranger)).status).toBe(400);
    expect((await User.findOne({ email: NEW_USER.email })).emailVerifiedAt).toBeUndefined();

    expect((await verify(first, body.token)).status).toBe(400);
    expect((await verify(second, body.token)).status).toBe(204);
    expect((await User.findOne({ email: NEW_USER.email })).emailVerifiedAt).toBeInstanceOf(Date);

    await resend();
    expect(mailer.sendVerification).toHaveBeenCalledTimes(2);
  });

  it('exige une session pour renvoyer le lien', async () => {
    expect((await post('resend-verification')).status).toBe(401);
  });
});

describe('POST /google', () => {
  const previousClientId = process.env.GOOGLE_CLIENT_ID;
  beforeEach(() => { process.env.GOOGLE_CLIENT_ID = 'test.apps.googleusercontent.com'; });
  afterEach(() => {
    jest.restoreAllMocks();
    if (previousClientId === undefined) {delete process.env.GOOGLE_CLIENT_ID;} else {process.env.GOOGLE_CLIENT_ID = previousClientId;}
  });

  const google = (claims, body = {}) => {
    jest.spyOn(OAuth2Client.prototype, 'verifyIdToken').mockResolvedValue({
      getPayload: () => ({ sub: 'g-1', name: 'Léa', email_verified: true, iss: 'https://accounts.google.com', ...claims }),
    });
    return post('google', { idToken: 'x', ...body });
  };
  const localUser = (extra) => User.create({ email: 'lea@gmail.com', name: 'Léa', password: 'hash', ...extra });

  it('refuse si Google n’est pas configuré', async () => {
    delete process.env.GOOGLE_CLIENT_ID;
    expect((await post('google', { idToken: 'x' })).status).toBe(503);
  });

  it('refuse sans idToken ou avec un token invalide', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(OAuth2Client.prototype, 'verifyIdToken').mockRejectedValue(new Error('invalid'));
    expect((await post('google', {})).status).toBe(400);
    expect((await post('google', { idToken: 'x' })).status).toBe(401);
  });

  it.each([{ email_verified: false }, { email_verified: undefined }, { iss: 'https://evil.example' }, { sub: undefined }])(
    'refuse les claims %j', async (claims) => {
      expect((await google({ email: 'x@gmail.com', ...claims }, { consent: true })).status).toBe(401);
      expect(await User.exists({ email: 'x@gmail.com' })).toBeNull();
    });

  it('ne crée un compte qu’avec le consentement, puis reconnecte sans', async () => {
    const claims = { email: 'Nouvelle@example.com' };
    expect((await google(claims)).body.code).toBe('CONSENT_REQUIRED');

    const created = await google(claims, { consent: true });
    expect(created.status).toBe(200);
    expect(created.body.user).toMatchObject({ email: 'nouvelle@example.com', emailVerified: true, hasConsented: true });
    expect((await google(claims)).status).toBe(200);
  });

  it('retire le mot de passe et les sessions d’un compte local jamais confirmé avant de le lier', async () => {
    const user = await localUser();
    await RefreshToken.create({ user: user._id, tokenHash: 'h', family: 'f', expiresAt: new Date(Date.now() + 1e6) });
    expect((await google({ email: 'lea@gmail.com' })).status).toBe(200);
    const linked = await User.findById(user._id);
    expect(linked).toMatchObject({ googleId: 'g-1', password: undefined });
    expect(linked.emailVerifiedAt).toBeInstanceOf(Date);
    expect(await RefreshToken.exists({ family: 'f' })).toBeNull();
  });

  it('garde le mot de passe d’un compte confirmé', async () => {
    const user = await localUser({ emailVerifiedAt: new Date() });
    expect((await google({ email: 'lea@gmail.com' })).status).toBe(200);
    expect(await User.findById(user._id)).toMatchObject({ googleId: 'g-1', password: 'hash' });
  });

  it.each([
    ['un administrateur', { role: 'Admin' }, 'lea@gmail.com'],
    ['un compte lié à un autre Google', { googleId: 'g-2' }, 'lea@gmail.com'],
    ['une adresse que Google ne contrôle pas', { email: 'lea@autre.com' }, 'lea@autre.com'],
  ])('refuse de lier %s', async (_label, extra, email) => {
    const user = await localUser(extra);
    expect((await google({ email })).status).toBe(409);
    expect((await User.findById(user._id)).password).toBe('hash');
  });
});

it('refuse de démarrer sans JWT_SECRET', () => {
  const secret = process.env.JWT_SECRET;
  delete process.env.JWT_SECRET;
  try {
    jest.isolateModules(() => {
      expect(() => require('../middleware/auth')).toThrow(/JWT_SECRET est requis/);
    });
  } finally {
    process.env.JWT_SECRET = secret;
  }
});
