const request = require('supertest');
const app = require('../app');

describe('Feature Flags API', () => {
  let adminToken;

  beforeEach(async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@admin.com', password: 'admin' });
    adminToken = res.body.token;
  });

  it('retourne la liste des flags', async () => {
    const res = await request(app).get('/api/flags');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.some((flag) => flag.key === 'maintenance_mode')).toBe(true);
  });

  it('permet à un administrateur de mettre à jour un flag', async () => {
    const res = await request(app)
      .patch('/api/flags/maintenance_mode')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ enabled: true });

    expect(res.status).toBe(200);
    expect(res.body.key).toBe('maintenance_mode');
    expect(res.body.enabled).toBe(true);
  });

  it('refuse la mise à jour d’un flag inconnu', async () => {
    const res = await request(app)
      .patch('/api/flags/unknown_flag')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ enabled: true });

    expect(res.status).toBe(404);
  });

  it('réserve la modification aux administrateurs', async () => {
    const { body } = await request(app).post('/api/auth/login').send({ email: 'user@user.com', password: 'user123' });
    const patch = () => request(app).patch('/api/flags/maintenance_mode').send({ enabled: true });
    expect((await patch()).status).toBe(401);
    expect((await patch().set('Authorization', `Bearer ${body.token}`)).status).toBe(403);
    expect((await patch().set('Authorization', `Bearer ${adminToken}`).send({ enabled: 'oui' })).status).toBe(400);
  });
});
