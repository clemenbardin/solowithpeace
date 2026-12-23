const http = require('http');
const { randomUUID } = require('crypto');
const bcrypt = require('bcryptjs');
const request = require('supertest');
const { io: connect } = require('socket.io-client');

jest.mock('../services/mailer', () => ({
  sendSanction: jest.fn().mockResolvedValue(),
  sendReportHandled: jest.fn().mockResolvedValue(),
  sendAccountDeleted: jest.fn().mockResolvedValue(),
}));

const app = require('../app');
const mailer = require('../services/mailer');
const { attachRealtime } = require('../realtime');
const Block = require('../models/Block');
const ContactAttempt = require('../models/ContactAttempt');
const EmailToken = require('../models/EmailToken');
const Matching = require('../models/Matching');
const Message = require('../models/Message');
const RefreshToken = require('../models/RefreshToken');
const Report = require('../models/Report');
const Trip = require('../models/Trip');
const TripQuota = require('../models/TripQuota');
const User = require('../models/User');
const accounts = require('../services/accounts');
const { anonymizeOldReports } = require('../services/retention');
const { sendMessage } = require('../services/messages');
const { signAccessToken } = require('../middleware/auth');
const { today, addDays, fromDay } = require('../lib/dates');

let admin; let lea; let thomas; let eve; let leaTrip; let thomasTrip; let matching;

const api = (user, method, path, body) => request(app)[method](`/api${path}`).set('Authorization', `Bearer ${signAccessToken(user)}`).send(body);
const member = async (name) => User.create({
  name, email: `${name}@test.com`.toLowerCase(), password: await bcrypt.hash('motdepasse', 4), role: 'Voyageur', avatar_initials: 'XX', interests: ['Tech'],
  preferences: { timeSlots: ['Soirée'], activityTypes: ['Repas'], groupSize: 'En duo' },
  emailVerifiedAt: new Date(), onboardingCompletedAt: new Date(), consents: [{ version: 'v1' }],
});
const travel = (owner) => Trip.create({
  owner: owner._id, destination: 'Lyon', destinationKey: 'lyon', startDate: fromDay(today()), endDate: fromDay(addDays(today(), 5)),
});
const say = (user, text) => sendMessage(matching, user._id, { text, clientId: randomUUID() });
const report = async (body) => (await api(lea, 'post', '/reports', { userId: thomas.id, matchingId: matching.id, reason: 'Harcèlement ou menaces', ...body })).body.id;
const decide = (id, decision, by = admin) => api(by, 'patch', `/reports/${id}`, { decision });
const login = (user) => request(app).post('/api/auth/login').send({ email: user.email, password: 'motdepasse' });

beforeEach(async () => {
  jest.clearAllMocks();
  jest.spyOn(console, 'log').mockImplementation(() => {});
  admin = await User.findOne({ role: 'Admin' });
  [lea, thomas, eve] = await Promise.all(['Léa', 'Thomas', 'Eve'].map(member));
  [leaTrip, thomasTrip] = await Promise.all([lea, thomas].map(travel));
  matching = await Matching.create({
    key: 'k', requester: lea._id, recipient: thomas._id, requesterTrip: leaTrip._id, recipientTrip: thomasTrip._id,
    city: 'Lyon', startDate: leaTrip.startDate, endDate: leaTrip.endDate, score: 70, status: 'accepted',
  });
});
afterEach(() => jest.restoreAllMocks());

describe('file de modération', () => {
  it('est réservée aux administrateurs, selon leur rôle actuel', async () => {
    const id = await report();
    const calls = (user) => [api(user, 'get', '/reports'), api(user, 'get', `/reports/${id}/messages`), decide(id, 'ban', user)];
    for (const { status } of await Promise.all(calls(thomas))) {expect(status).toBe(403);}
    const token = signAccessToken(admin);
    await User.updateOne({ _id: admin._id }, { role: 'Voyageur' });
    expect((await request(app).get('/api/reports').set('Authorization', `Bearer ${token}`)).status).toBe(403);
  });

  it('présente d’abord les cas prioritaires, avec les antécédents et sans email', async () => {
    await report({ reason: 'Faux profil ou arnaque' });
    await report({ details: 'Il insiste' });
    const { body } = await api(admin, 'get', '/reports');
    expect(body.total).toBe(2);
    expect(body.reports[0]).toMatchObject({
      reason: 'Harcèlement ou menaces', priority: true, details: 'Il insiste', status: 'pending', decision: null,
      author: { name: 'Léa' }, target: { name: 'Thomas', banned: false, suspendedUntil: null }, history: { reports: 2, sanctions: 0 },
    });
    expect(JSON.stringify(body)).not.toContain('@test.com');
  });

  it('garde les 20 derniers messages chiffrés, même si le voyage est supprimé', async () => {
    for (let i = 1; i <= 21; i++) {await say(i % 2 ? thomas : lea, `message ${i}`);}
    const id = await report();
    await api(thomas, 'delete', `/trips/${thomasTrip.id}`);
    expect(await Message.countDocuments()).toBe(0);
    expect(JSON.stringify(await Report.findById(id).lean())).not.toContain('message 2');
    const { body } = await api(admin, 'get', `/reports/${id}/messages`);
    expect(body).toHaveLength(20);
    expect(body[0]).toMatchObject({ from: 'author', text: 'message 2' });
    expect(body.at(-1)).toMatchObject({ from: 'target', text: 'message 21' });
    expect((await api(admin, 'get', `/reports/${'a'.repeat(24)}/messages`)).status).toBe(404);
  });
});

it('laisse l’auteur suivre ses signalements, sans la décision', async () => {
  const id = await report({ details: 'Il insiste' });
  await decide(id, 'ban');
  await report();
  const { body } = await api(lea, 'get', '/reports/mine');
  expect(body).toHaveLength(2);
  expect(body[0]).toMatchObject({ examined: false, firstName: 'Thomas' });
  expect(body[1]).toEqual({ id, reason: 'Harcèlement ou menaces', details: 'Il insiste', createdAt: expect.any(String), examined: true, firstName: 'Thomas' });
  expect((await api(thomas, 'get', '/reports/mine')).status).toBe(403); // compte fermé
  expect((await api(eve, 'get', '/reports/mine')).body).toEqual([]);
});

describe('décisions', () => {
  it('classe sans suite ou avertit, sans couper l’accès', async () => {
    expect((await decide(await report(), 'dismissed')).body.status).toBe('dismissed');
    expect(mailer.sendSanction).not.toHaveBeenCalled();
    expect((await decide(await report(), 'warning')).body.status).toBe('resolved');
    expect(mailer.sendSanction.mock.calls[0]).toMatchObject([{ email: 'thomas@test.com' }, 'warning']);
    expect(mailer.sendReportHandled).toHaveBeenCalledTimes(2);
    expect((await login(thomas)).status).toBe(200);
    const { body } = await api(admin, 'get', '/reports?status=closed');
    expect(body.reports[0]).toMatchObject({ decision: 'warning', history: { reports: 2, sanctions: 1 } });
  });

  it('suspend tout de suite, puis rend l’accès à la fin', async () => {
    const { headers } = await login(thomas);
    await decide(await report(), 'suspension');
    expect((await api(thomas, 'get', '/trips')).body.code).toBe('ACCOUNT_SUSPENDED');
    expect((await login(thomas)).body.message).toMatch(/suspendu jusqu’au \d+/);
    expect((await request(app).post('/api/auth/refresh').set('Cookie', headers['set-cookie'])).status).toBe(401);
    await travel(eve);
    const names = async () => (await api(lea, 'get', `/trips/${leaTrip.id}/matches`)).body.map(({ person }) => person.firstName).sort();
    expect(await names()).toEqual(['Eve']);
    await User.updateOne({ _id: thomas._id }, { suspendedUntil: new Date(Date.now() - 1000) });
    expect((await login(thomas)).status).toBe(200);
    expect(await names()).toEqual(['Eve', 'Thomas']);
  });

  it('ferme le compte et coupe la messagerie ouverte', async () => {
    const server = http.createServer(app);
    const io = attachRealtime(server);
    await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
    const socket = connect(`http://127.0.0.1:${server.address().port}`, { auth: { token: signAccessToken(thomas) }, reconnection: false, forceNew: true });
    try {
      await new Promise((resolve) => { socket.once('connect', resolve); });
      const closed = new Promise((resolve) => { socket.once('disconnect', resolve); });
      await Matching.create({ ...matching.toObject(), _id: undefined, key: 'k2', status: 'pending' });
      await decide(await report(), 'ban');
      expect(await closed).toBe('io server disconnect');
      const refused = new Promise((resolve) => { socket.once('connect_error', resolve); });
      socket.connect();
      expect((await refused).data.code).toBe('ACCOUNT_BANNED');
    } finally {
      socket.disconnect();
      await io.close();
    }
    expect((await login(thomas)).body.code).toBe('ACCOUNT_BANNED');
    expect(await Matching.countDocuments({ status: 'pending' })).toBe(0);
  });

  it('n’accepte qu’une décision, même en simultané', async () => {
    const id = await report();
    const replies = await Promise.all([decide(id, 'dismissed'), decide(id, 'ban')]);
    expect(replies.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect((await decide(id, 'perpète')).status).toBe(400);
    expect((await decide('a'.repeat(24), 'ban')).status).toBe(404);
  });

  it('ne sanctionne pas un administrateur', async () => {
    const id = await report();
    await User.updateOne({ _id: thomas._id }, { role: 'Admin' });
    expect((await decide(id, 'ban')).body.code).toBe('TARGET_IS_ADMIN');
    expect((await decide(id, 'dismissed')).status).toBe(200);
  });

  it('remet le signalement dans la file si la sanction échoue', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const id = await report();
    jest.spyOn(User, 'updateOne').mockRejectedValueOnce(new Error('panne'));
    expect((await decide(id, 'ban')).status).toBe(500);
    expect(await Report.findById(id)).toMatchObject({ status: 'pending', decision: undefined });
  });
});

it('anonymise les signalements après 12 mois', async () => {
  await say(thomas, 'bonjour');
  const [old, recent] = [await report({ details: 'x' }), await report()];
  await Report.collection.updateOne({ _id: (await Report.findById(old))._id }, { $set: { createdAt: new Date(Date.now() - 370 * 86_400_000) } });
  expect(await anonymizeOldReports()).toBe(1);
  expect(await anonymizeOldReports()).toBe(0);
  const saved = await Report.findById(old).lean();
  expect(saved).toMatchObject({ reason: 'Harcèlement ou menaces' });
  for (const field of ['author', 'target', 'matching', 'details', 'evidence']) {expect(saved[field]).toBeUndefined();}
  expect((await api(admin, 'get', '/reports')).body.reports.map(({ id }) => id)).toEqual([recent]);
});

describe('données et suppression du compte', () => {
  const remove = (user, body) => api(user, 'delete', '/users/me', body);

  it('exporte ses propres données seulement', async () => {
    await say(lea, 'mon message');
    await say(thomas, 'message de Thomas');
    await report({ details: 'mes précisions' });
    const { body } = await api(lea, 'get', '/users/me/export');
    expect(body).toMatchObject({
      profile: { email: 'léa@test.com' }, consents: [{ version: 'v1' }], trips: [{ destination: 'Lyon', startDate: today() }],
      contacts: [{ city: 'Lyon', status: 'accepted', direction: 'sent' }], messages: [{ text: 'mon message' }], reports: [{ details: 'mes précisions' }],
    });
    expect(JSON.stringify(body)).not.toMatch(/Thomas|thomas@/);
  });

  it('exige le mot de passe, sauf pour un compte Google', async () => {
    expect((await remove(lea, {})).body.code).toBe('INVALID_PASSWORD');
    expect((await remove(lea, { password: 'faux' })).status).toBe(403);
    expect(await User.exists({ _id: lea._id })).toBeTruthy();
    await User.updateOne({ _id: lea._id }, { $unset: { password: 1 }, $set: { googleId: 'g' } });
    expect((await remove(lea, {})).status).toBe(204);
    expect((await remove(admin, { password: 'admin' })).status).toBe(403);
  });

  it('ne laisse aucune trace de la personne en base', async () => {
    await say(lea, 'de Léa');
    await say(thomas, 'de Thomas');
    const authored = await report({ details: 'secret' });
    const received = (await api(thomas, 'post', '/reports', { userId: lea.id, matchingId: matching.id, reason: 'Autre', details: 'Léa a dit…' })).body.id;
    await Promise.all([
      Block.create({ userA: lea._id, userB: eve._id, blockedBy: eve._id }),
      ContactAttempt.create({ requester: lea._id, recipient: eve._id }),
      TripQuota.create({ owner: lea._id, cityKey: 'lyon', windows: [], updatedAt: new Date() }),
      EmailToken.create({ user: lea._id, purpose: 'reset', tokenHash: 'h', expiresAt: new Date(Date.now() + 1000) }),
    ]);
    await login(lea);

    const res = await remove(lea, { password: 'motdepasse' });
    expect(res.status).toBe(204);
    expect(res.headers['set-cookie'][0]).toMatch(/swp_refresh=;/);
    expect(mailer.sendAccountDeleted.mock.calls[0][0].email).toBe('léa@test.com');

    for (const model of [User, Trip, TripQuota, ContactAttempt, Matching, Message, Block, EmailToken, RefreshToken, Report]) {
      expect(JSON.stringify(await model.find().lean())).not.toContain(lea.id);
    }
    // Le signalement de Léa reste traitable, avec les seuls messages de Thomas.
    expect(await Report.findById(authored).lean()).toMatchObject({ status: 'pending', target: thomas._id, evidence: [{ sender: thomas._id }] });
    expect((await api(admin, 'get', `/reports/${authored}/messages`)).body).toMatchObject([{ from: 'target', text: 'de Thomas' }]);
    const closed = await Report.findById(received).lean();
    expect(closed.status).toBe('dismissed');
    expect(closed.details).toBeUndefined();
    expect(await Trip.countDocuments({ owner: thomas._id })).toBe(1);
    expect((await api(lea, 'get', '/users/me')).status).toBe(401);
  });

  it('peut reprendre une suppression interrompue', async () => {
    jest.spyOn(Trip, 'deleteMany').mockRejectedValueOnce(new Error('panne'));
    await expect(accounts.eraseAccount(lea._id)).rejects.toThrow('panne');
    expect(await User.exists({ _id: lea._id })).toBeTruthy();
    await accounts.eraseAccount(lea._id);
    expect(await User.exists({ _id: lea._id })).toBeNull();
  });
});
