const request = require('supertest');
const app = require('../app');

const login = async (email, password) =>
  (await request(app).post('/api/auth/login').send({ email, password })).body.token;

const TESTIMONIAL = { author_name: 'Léa D', author_initials: 'LD', quote_title: 'Super', quote_body: 'Très bien' };

describe.each([
  ['trips', { title: 'Lisbonne', destination: 'Portugal' }, { title: 'Porto' }],
  ['testimonials', TESTIMONIAL, { quote_title: 'Génial' }],
])('Administration de /api/%s', (resource, payload, update) => {
  const url = `/api/${resource}`;
  const unknownId = '507f1f77bcf86cd799439011';
  let admin;
  let voyageur;

  beforeEach(async () => {
    admin = { Authorization: `Bearer ${await login('admin@admin.com', 'admin')}` };
    voyageur = { Authorization: `Bearer ${await login('user@user.com', 'user123')}` };
  });

  it('refuse l’écriture sans token ou sans rôle admin', async () => {
    expect((await request(app).post(url).send(payload)).status).toBe(401);
    expect((await request(app).post(url).set(voyageur).send(payload)).status).toBe(403);
    expect((await request(app).put(`${url}/${unknownId}`).set(voyageur).send(update)).status).toBe(403);
    expect((await request(app).delete(`${url}/${unknownId}`).set(voyageur)).status).toBe(403);
  });

  it('crée, modifie puis supprime', async () => {
    const created = await request(app).post(url).set(admin).send(payload);
    expect(created.status).toBe(201);
    const target = `${url}/${created.body._id}`;

    const updated = await request(app).put(target).set(admin).send(update);
    expect(updated.status).toBe(200);
    expect(updated.body).toMatchObject(update);

    expect((await request(app).delete(target).set(admin)).status).toBe(200);
    expect((await request(app).delete(target).set(admin)).status).toBe(404);
  });

  it('valide les champs requis et les ressources inconnues', async () => {
    expect((await request(app).post(url).set(admin).send({})).status).toBe(400);
    expect((await request(app).put(`${url}/${unknownId}`).set(admin).send(update)).status).toBe(404);
  });
});
