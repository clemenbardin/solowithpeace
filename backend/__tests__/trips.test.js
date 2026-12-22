const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const app = require('../app');
const Trip = require('../models/Trip');
const TripQuota = require('../models/TripQuota');
const User = require('../models/User');
const { resolveCity } = require('../lib/cities');
const { today, addDays, fromDay } = require('../lib/dates');

const inDays = (count) => addDays(today(), count);
const TRIP = { destination: 'Barcelone', startDate: inDays(10), endDate: inDays(14) };

describe('/api/trips', () => {
  let user;
  let api;

  const as = ({ _id, role }) => {
    const auth = `Bearer ${jwt.sign({ id: _id.toString(), role }, process.env.JWT_SECRET)}`;
    return (method, path = '', body) => request(app)[method](`/api/trips${path}`).set('Authorization', auth).send(body);
  };
  // Insertion directe, pour les séjours passés que l'API refuse de créer.
  const insert = (start, end, extra) => Trip.create({
    owner: user._id, destination: 'Lyon', destinationKey: 'lyon', startDate: fromDay(inDays(start)), endDate: fromDay(inDays(end)), ...extra,
  });

  beforeEach(async () => {
    user = await User.findOneAndUpdate({ email: 'user@user.com' }, { onboardingCompletedAt: new Date() }, { returnDocument: 'after' });
    api = as(user);
  });

  it('exige une session sur toutes les routes', async () => {
    const id = new mongoose.Types.ObjectId();
    for (const [method, path] of [['get', ''], ['post', ''], ['get', `/${id}`], ['put', `/${id}`], ['delete', `/${id}`]]) {
      expect((await request(app)[method](`/api/trips${path}`)).status).toBe(401);
    }
  });

  it('crée, liste, modifie puis supprime un voyage', async () => {
    const created = await api('post', '', { ...TRIP, destination: ' barcelona, Spain ' });
    expect(created.status).toBe(201);
    expect(created.body).toEqual({ id: expect.any(String), ...TRIP, status: 'upcoming' });
    const path = `/${created.body.id}`;

    expect((await api('get')).body).toEqual([created.body]);
    expect((await api('get', path)).body).toEqual(created.body);

    const updated = await api('put', path, { ...TRIP, destination: 'Porto', endDate: inDays(20) });
    expect(updated.body).toMatchObject({ destination: 'Porto', endDate: inDays(20) });

    expect((await api('delete', path)).status).toBe(204);
    expect((await api('get')).body).toEqual([]);
    expect((await api('delete', path)).status).toBe(404);
  });

  it('cache les voyages des autres, même à un administrateur', async () => {
    const { id } = (await api('post', '', TRIP)).body;
    const other = as(await User.findOne({ role: 'Admin' }));
    expect((await other('get')).body).toEqual([]);
    expect((await other('get', `/${id}`)).status).toBe(404);
    expect((await other('put', `/${id}`, TRIP)).status).toBe(404);
    expect((await other('delete', `/${id}`)).status).toBe(404);
    expect(await Trip.exists({ _id: id })).toBeTruthy();
  });

  it.each([
    ['ville vide', { destination: ' ' }, 'destination'],
    ['ville sans lettre', { destination: ', France' }, 'destination'],
    ['date inexistante', { startDate: '2027-02-30' }, 'startDate'],
    ['départ avant l’arrivée', { endDate: inDays(9) }, 'endDate'],
    ['séjour trop long', { endDate: inDays(191) }, 'endDate'],
    ['arrivée passée', { startDate: inDays(-2) }, 'startDate'],
    ['arrivée trop lointaine', { startDate: inDays(800), endDate: inDays(801) }, 'startDate'],
  ])('refuse : %s', async (_label, change, field) => {
    const res = await api('post', '', { ...TRIP, ...change });
    expect(res.status).toBe(400);
    expect(res.body.details[0].field).toBe(field);
  });

  it('n’accepte pas qu’un client choisisse le propriétaire', async () => {
    expect((await api('post', '', { ...TRIP, owner: new mongoose.Types.ObjectId() })).status).toBe(400);
  });

  it('refuse deux séjours qui se chevauchent dans la même ville, pas dans une autre', async () => {
    await api('post', '', TRIP);
    const overlap = { destination: 'Barcelona', startDate: TRIP.endDate, endDate: inDays(18) };
    expect((await api('post', '', overlap)).body.code).toBe('TRIP_OVERLAP');
    expect((await api('post', '', { ...overlap, destination: 'Lyon' })).status).toBe(201);
    const later = await api('post', '', { ...overlap, startDate: inDays(15) });
    expect(later.status).toBe(201);
    expect((await api('put', `/${later.body.id}`, overlap)).status).toBe(409);
    expect((await api('put', `/${later.body.id}`, { ...overlap, startDate: inDays(16) })).status).toBe(200);
  });

  it('réserve la création aux voyageurs ayant terminé leur profil', async () => {
    await User.updateOne({ _id: user._id }, { $unset: { onboardingCompletedAt: 1 } });
    expect((await api('post', '', TRIP)).body.code).toBe('ONBOARDING_REQUIRED');
    // Le token annonce encore « Voyageur » : c'est la base qui fait foi.
    await User.updateOne({ _id: user._id }, { role: 'Local', onboardingCompletedAt: new Date() });
    expect((await api('post', '', TRIP)).body.code).toBe('TRAVELLERS_ONLY');
  });

  it('limite le nombre de voyages à venir', async () => {
    for (let i = 0; i < 20; i++) {await insert(i * 2, i * 2 + 1);}
    expect((await api('post', '', TRIP)).body.code).toBe('TOO_MANY_TRIPS');
  });

  it('empêche de balayer les dates d’une ville, même en supprimant ses voyages', async () => {
    const attempt = async (day) => {
      const res = await api('post', '', { ...TRIP, startDate: inDays(day), endDate: inDays(day) });
      if (res.status === 201) {await api('delete', `/${res.body.id}`);}
      return res.status;
    };
    for (const day of [10, 11, 12, 13]) {expect(await attempt(day)).toBe(201);}
    expect(await attempt(14)).toBe(429);
    expect(await attempt(10)).toBe(201); // dates déjà essayées
    // Un envoi identique et simultané ne sert pas de laissez-passer.
    const parallel = await Promise.all(Array.from({ length: 8 }, () => api('post', '', { ...TRIP, startDate: inDays(20), endDate: inDays(20) })));
    expect(parallel.every(({ status }) => status === 429)).toBe(true);
    const { id } = (await api('post', '', { ...TRIP, destination: 'Lyon' })).body;
    expect((await api('put', `/${id}`, { ...TRIP, endDate: inDays(30) })).body.code).toBe('TOO_MANY_CHANGES');
    expect((await api('get', `/${id}`)).body.destination).toBe('Lyon');
  });

  it('applique la limite à des envois simultanés, puis la lève après 7 jours', async () => {
    const send = (day) => api('post', '', { ...TRIP, startDate: inDays(day), endDate: inDays(day) });
    const results = await Promise.all(Array.from({ length: 10 }, (_, i) => send(10 + i)));
    const accepted = results.filter(({ status }) => status === 201).length;
    expect(accepted).toBeGreaterThan(0);
    expect(accepted).toBeLessThanOrEqual(4);
    await TripQuota.updateMany({}, { $set: { 'windows.$[].at': new Date(Date.now() - 8 * 24 * 3600 * 1000) } });
    expect((await send(40)).status).toBe(201);
  });

  it('distingue les séjours en cours et terminés', async () => {
    const past = await insert(-10, -5);
    const current = await insert(-3, 0);
    expect((await api('get')).body.map((trip) => trip.status)).toEqual(['completed', 'ongoing']);

    const update = { destination: 'Lyon', startDate: inDays(-3), endDate: inDays(5) };
    expect((await api('put', `/${current._id}`, update)).status).toBe(200);
    expect((await api('put', `/${current._id}`, { ...update, startDate: inDays(-4) })).status).toBe(400);
    expect((await api('put', `/${past._id}`, TRIP)).body.code).toBe('TRIP_COMPLETED');
  });

  it('ignore les anciens voyages de groupe', async () => {
    await Trip.collection.insertOne({ title: 'Ancien', destination: 'Japon', spots_total: 8 });
    expect((await api('get')).body).toEqual([]);
  });

  it('refuse un identifiant invalide', async () => {
    expect((await api('get', '/abc')).status).toBe(400);
  });

  it('fait supprimer le voyage par MongoDB 30 jours après sa fin', async () => {
    await Trip.syncIndexes();
    const ttl = (await Trip.collection.indexes()).find((index) => index.expireAfterSeconds !== undefined);
    expect(ttl).toMatchObject({ key: { endDate: 1 }, expireAfterSeconds: 30 * 24 * 3600 });
  });
});

it.each([
  ['barcelona', 'Barcelone'], ['BARCELONE', 'Barcelone'], ['Barcelone, Espagne', 'Barcelone'], ['sao  paulo', 'sao paulo'],
])('resolveCity(%s) = %s', (input, name) => expect(resolveCity(input).name).toBe(name));

it('ignore accents et ponctuation pour comparer deux villes', () => {
  expect(resolveCity('Saint-Étienne').key).toBe(resolveCity('saint etienne').key);
});
