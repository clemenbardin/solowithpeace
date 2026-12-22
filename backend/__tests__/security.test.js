const request = require('supertest');

const loadApp = (env) => {
  const previous = { ...process.env };
  Object.assign(process.env, env);
  let app;
  jest.isolateModules(() => {
    // Seule la limitation est testée : aucune requête n'atteint la base.
    app = require('../app');
  });
  return { app, restore: () => { process.env = previous; } };
};

describe('Limitation des requêtes', () => {
  let ctx;
  beforeEach(() => { ctx = loadApp({ AUTH_RATE_LIMIT: '2', API_RATE_LIMIT: '5', PROXY_SECRET: 'secret-proxy' }); });
  afterEach(() => ctx.restore());

  const login = (headers = {}) => request(ctx.app).post('/api/auth/login').set(headers).send({});
  const viaProxy = (ip) => ({ 'x-client-ip': ip, 'x-proxy-secret': 'secret-proxy' });

  it('bloque après la limite sur /auth', async () => {
    expect((await login()).status).toBe(400);
    await login();
    const res = await login();
    expect(res.status).toBe(429);
    expect(res.body.code).toBe('RATE_LIMITED');
  });

  it('compte séparément les visiteurs transmis par le proxy', async () => {
    await login(viaProxy('1.1.1.1'));
    await login(viaProxy('1.1.1.1'));
    expect((await login(viaProxy('1.1.1.1'))).status).toBe(429);
    expect((await login(viaProxy('2.2.2.2'))).status).toBe(400);
  });

  it('ignore une IP annoncée sans le bon secret', async () => {
    await login({ 'x-client-ip': '1.1.1.1', 'x-proxy-secret': 'faux' });
    await login({ 'x-client-ip': '2.2.2.2' });
    expect((await login({ 'x-client-ip': '3.3.3.3' })).status).toBe(429);
  });

  it('applique la limite générale, sans bloquer le health check', async () => {
    for (let i = 0; i < 5; i++) {expect((await request(ctx.app).get('/api/inconnu')).status).toBe(404);}
    expect((await request(ctx.app).get('/api/inconnu')).status).toBe(429);
    expect((await request(ctx.app).get('/api/health')).status).toBe(200);
  });
});

it('envoie les en-têtes Helmet et n’ouvre pas CORS', async () => {
  const res = await request(require('../app')).get('/api/health').set('Origin', 'https://evil.example');
  expect(res.headers['content-security-policy']).toBeDefined();
  expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
  expect(res.headers['referrer-policy']).toBe('no-referrer');
  expect(res.headers['access-control-allow-origin']).toBeUndefined();
});

describe('mailer', () => {
  const mailer = require('../services/mailer');
  const nodemailer = require('nodemailer');
  const user = { email: 'lea@test.com' };
  const previous = { ...process.env };
  afterEach(() => { process.env = { ...previous }; jest.restoreAllMocks(); });

  it('envoie le lien par SMTP', async () => {
    const sendMail = jest.fn().mockResolvedValue();
    jest.spyOn(nodemailer, 'createTransport').mockReturnValue({ sendMail });
    Object.assign(process.env, { SMTP_URL: 'smtp://x', APP_URL: 'https://swp.test' });
    await mailer.sendPasswordReset(user, 'abc');
    expect(sendMail.mock.calls[0][0]).toMatchObject({ to: user.email, text: expect.stringContaining('https://swp.test/reinitialisation?token=abc') });
  });

  it('n’affiche le lien secret dans les logs qu’en développement', async () => {
    delete process.env.SMTP_URL;
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    process.env.NODE_ENV = 'production';
    await mailer.sendVerification(user, 'secret-token');
    process.env.NODE_ENV = 'development';
    await mailer.sendVerification(user, 'secret-token');
    expect(JSON.stringify(error.mock.calls)).not.toContain('secret-token');
    expect(JSON.stringify(log.mock.calls)).toContain('secret-token');
  });
});
