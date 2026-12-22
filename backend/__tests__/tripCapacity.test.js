const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const app = require('../app');
const Trip = require('../models/Trip');

const auth = (role, id = new mongoose.Types.ObjectId().toString()) => ({
  Authorization: `Bearer ${jwt.sign({ id, role }, process.env.JWT_SECRET)}`,
});

describe('Capacité des voyages', () => {
  let trip;
  let url;

  beforeEach(async () => {
    const members = [1, 2, 3].map(() => ({ user: new mongoose.Types.ObjectId() }));
    trip = await Trip.create({ title: 'Capacité', destination: 'Lyon', spots_total: 4, spots_left: 1, members });
    url = `/api/trips/${trip._id}`;
  });

  afterEach(() => Trip.deleteOne({ _id: trip._id }));

  const update = (body) => request(app).put(url).set(auth('Admin')).send(body);

  it('recalcule les places restantes depuis les inscrits', async () => {
    const res = await update({ spots_total: 10, spots_left: 10, members: [] });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ spots_total: 10, spots_left: 7 });
    expect(res.body.members).toHaveLength(3);
  });

  it.each([2, 0, -1, 4.5, 'abc'])('refuse spots_total=%s', async (spots_total) => {
    expect((await update({ spots_total })).status).toBe(400);
    expect((await Trip.findById(trip._id)).spots_total).toBe(4);
  });

  it('ignore spots_left envoyé seul', async () => {
    const res = await update({ title: 'Nouveau', spots_left: 50 });
    expect(res.body).toMatchObject({ title: 'Nouveau', spots_left: 1 });
  });

  it('ignore spots_left et members à la création', async () => {
    const res = await request(app).post('/api/trips').set(auth('Admin'))
      .send({ title: 'Création', destination: 'Nice', spots_total: 5, spots_left: 99, members: trip.members });
    await Trip.deleteOne({ _id: res.body._id });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ spots_total: 5, spots_left: 5, members: [] });
  });

  it('n’attribue la dernière place qu’une fois en cas d’inscriptions simultanées', async () => {
    const results = await Promise.all([1, 2, 3, 4].map(() => request(app).post(`${url}/join`).set(auth('Voyageur'))));
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    const after = await Trip.findById(trip._id);
    expect(after.spots_left).toBe(0);
    expect(after.members).toHaveLength(4);
  });
});
