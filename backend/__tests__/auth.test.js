const request = require('supertest');
const app = require('../app');

describe('Auth Routes', () => {
  describe('POST /api/auth/register', () => {
    it('crée un nouveau compte valide', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ email: 'register1@test.com', password: 'password123', name: 'Test User' });

      expect(res.status).toBe(201);
      expect(res.body.token).toBeDefined();
      expect(res.body.user.email).toBe('register1@test.com');
      expect(res.body.user.name).toBe('Test User');
    });

    it('refuse les champs manquants', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ email: 'incomplete@test.com' });

      expect(res.status).toBe(400);
      expect(res.body.error).toBeDefined();
    });

    it('refuse un mot de passe trop court (< 6 chars)', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ email: 'short@test.com', password: '123', name: 'Short' });

      expect(res.status).toBe(400);
    });

    it('refuse un email déjà existant', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ email: 'admin@admin.com', password: 'password123', name: 'Doublon' });

      expect(res.status).toBe(400);
    });
  });

  describe('POST /api/auth/login', () => {
    it('connecte avec des identifiants valides', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'admin@admin.com', password: 'admin' });

      expect(res.status).toBe(200);
      expect(res.body.token).toBeDefined();
      expect(res.body.user.email).toBe('admin@admin.com');
    });

    it('refuse un mot de passe incorrect', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'admin@admin.com', password: 'mauvais_mdp' });

      expect(res.status).toBe(401);
    });

    it('refuse un email inconnu', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'inconnu@test.com', password: 'password123' });

      expect(res.status).toBe(401);
    });

    it('refuse les champs manquants', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'admin@admin.com' });

      expect(res.status).toBe(400);
    });

    it('bloque les utilisateurs non-admin quand maintenance_mode est actif', async () => {
      const FeatureFlag = require('../models/FeatureFlag');
      await FeatureFlag.updateOne({ key: 'maintenance_mode' }, { enabled: true });

      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'user@user.com', password: 'user123' });

      expect(res.status).toBe(503);
      expect(res.body.error).toContain('maintenance');

      // Nettoyer après le test
      await FeatureFlag.updateOne({ key: 'maintenance_mode' }, { enabled: false });
    });

    it('permet aux admins de se connecter même en maintenance_mode', async () => {
      const FeatureFlag = require('../models/FeatureFlag');
      await FeatureFlag.updateOne({ key: 'maintenance_mode' }, { enabled: true });

      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'admin@admin.com', password: 'admin' });

      expect(res.status).toBe(200);
      expect(res.body.token).toBeDefined();

      // Nettoyer après le test
      await FeatureFlag.updateOne({ key: 'maintenance_mode' }, { enabled: false });
    });
  });

  describe('POST /api/auth/google', () => {
    const { OAuth2Client } = require('google-auth-library');
    const User = require('../models/User');
    const previousClientId = process.env.GOOGLE_CLIENT_ID;

    afterEach(() => {
      jest.restoreAllMocks();
      if (previousClientId === undefined) {
        delete process.env.GOOGLE_CLIENT_ID;
      } else {
        process.env.GOOGLE_CLIENT_ID = previousClientId;
      }
    });

    it('refuse si Google n’est pas configuré', async () => {
      delete process.env.GOOGLE_CLIENT_ID;

      const res = await request(app)
        .post('/api/auth/google')
        .send({ idToken: 'fake.token' });

      expect(res.status).toBe(503);
      expect(res.body.error).toMatch(/non configurée/i);
    });

    it('refuse sans idToken', async () => {
      process.env.GOOGLE_CLIENT_ID = 'test-client-id.apps.googleusercontent.com';

      const res = await request(app)
        .post('/api/auth/google')
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/idToken/i);
    });

    it('refuse un token Google invalide', async () => {
      process.env.GOOGLE_CLIENT_ID = 'test-client-id.apps.googleusercontent.com';
      jest.spyOn(OAuth2Client.prototype, 'verifyIdToken').mockRejectedValue(new Error('invalid token'));

      const res = await request(app)
        .post('/api/auth/google')
        .send({ idToken: 'invalid.token' });

      expect(res.status).toBe(401);
    });

    it('crée un utilisateur et renvoie un JWT si le token Google est valide', async () => {
      process.env.GOOGLE_CLIENT_ID = 'test-client-id.apps.googleusercontent.com';
      jest.spyOn(OAuth2Client.prototype, 'verifyIdToken').mockResolvedValue({
        getPayload: () => ({
          sub: 'google-sub-123',
          email: 'google.user@example.com',
          name: 'Google User',
          email_verified: true,
          iss: 'https://accounts.google.com',
          aud: 'test-client-id.apps.googleusercontent.com',
        }),
      });

      const res = await request(app)
        .post('/api/auth/google')
        .send({ idToken: 'valid.google.token' });

      expect(res.status).toBe(200);
      expect(res.body.token).toBeDefined();
      expect(res.body.user.email).toBe('google.user@example.com');
      expect(res.body.user.name).toBe('Google User');

      const saved = await User.findOne({ email: 'google.user@example.com' });
      expect(saved).toBeTruthy();
      expect(saved.googleId).toBe('google-sub-123');
      expect(saved.authProvider).toBe('google');
    });

    const mockGoogle = (claims) => {
      process.env.GOOGLE_CLIENT_ID = 'test-client-id.apps.googleusercontent.com';
      jest.spyOn(OAuth2Client.prototype, 'verifyIdToken').mockResolvedValue({
        getPayload: () => ({ name: 'Test', email_verified: true, iss: 'accounts.google.com', ...claims }),
      });
      return request(app).post('/api/auth/google').send({ idToken: 'valid.google.token' });
    };

    it('ne lie pas automatiquement un compte existant de même email', async () => {
      const res = await mockGoogle({ sub: 'google-sub-user', email: 'user@user.com' });

      expect(res.status).toBe(409);
      expect(res.body.token).toBeUndefined();
      expect((await User.findOne({ email: 'user@user.com' })).googleId).toBeUndefined();
    });

    it('reconnecte un compte déjà lié à Google', async () => {
      await mockGoogle({ sub: 'google-sub-retour', email: 'retour@example.com' });
      const res = await mockGoogle({ sub: 'google-sub-retour', email: 'retour@example.com' });

      expect(res.status).toBe(200);
      expect(res.body.user.email).toBe('retour@example.com');
    });

    it.each([false, undefined])('refuse email_verified=%s', async (email_verified) => {
      const res = await mockGoogle({ sub: 'google-sub-nv', email: 'nonverifie@example.com', email_verified });

      expect(res.status).toBe(401);
      expect(await User.exists({ email: 'nonverifie@example.com' })).toBeNull();
    });
  });

  it('refuse de démarrer sans JWT_SECRET', () => {
    const secret = process.env.JWT_SECRET;
    delete process.env.JWT_SECRET;
    try {
      jest.isolateModules(() => {
        expect(() => require('../routes/auth')).toThrow(/JWT_SECRET est requis/);
      });
    } finally {
      process.env.JWT_SECRET = secret;
    }
  });

  describe('POST /api/auth/logout', () => {
    it('répond avec succès', async () => {
      const res = await request(app).post('/api/auth/logout');
      expect(res.status).toBe(200);
      expect(res.body.message).toBeDefined();
    });
  });

  describe('GET /api/auth/me', () => {
    let token;

    beforeEach(async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'admin@admin.com', password: 'admin' });
      token = res.body.token;
    });

    it('retourne le profil avec un token valide', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.email).toBe('admin@admin.com');
    });

    it('refuse sans token', async () => {
      const res = await request(app).get('/api/auth/me');
      expect(res.status).toBe(401);
    });

    it('refuse un token invalide', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer token_invalide_xxx');

      expect(res.status).toBe(401);
    });

    it('refuse un header Authorization malformé', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'InvalidFormat');

      expect(res.status).toBe(401);
    });
  });
});
