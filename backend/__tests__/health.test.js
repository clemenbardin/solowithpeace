const request = require('supertest');
const app = require('../app');

describe('GET /api/health', () => {
  it('retourne status OK avec timestamp', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('OK');
    expect(res.body.timestamp).toBeDefined();
  });

  it('protège les métriques', async () => {
    const status = async (token) => (await request(app).get('/metrics').set('Authorization', `Bearer ${token}`)).status;
    expect(await status('')).toBe(200); // hors production, sans secret
    process.env.NODE_ENV = 'production';
    expect(await status('')).toBe(404);
    process.env.METRICS_TOKEN = 'secret';
    expect(await status('faux')).toBe(404);
    expect(await status('secret')).toBe(200);
    delete process.env.METRICS_TOKEN;
    process.env.NODE_ENV = 'test';
  });

  it('retourne 404 pour une route inconnue', async () => {
    const res = await request(app).get('/api/route-inexistante');
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('NOT_FOUND');
  });
});
