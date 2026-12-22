const http = require('http');
const { randomUUID, randomBytes } = require('crypto');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const { io: connect } = require('socket.io-client');

jest.mock('../services/mailer', () => ({ sendNewMessage: jest.fn().mockResolvedValue() }));

const app = require('../app');
const mailer = require('../services/mailer');
const { attachRealtime } = require('../realtime');
const Matching = require('../models/Matching');
const Message = require('../models/Message');
const Trip = require('../models/Trip');
const User = require('../models/User');
const { signAccessToken } = require('../middleware/auth');
const { createCipher } = require('../lib/messageCipher');
const { createThrottle } = require('../lib/throttle');
const { today, addDays, fromDay } = require('../lib/dates');

const inDays = (count) => addDays(today(), count);
const newKey = () => randomBytes(32).toString('base64');

describe('chiffrement', () => {
  const [first, second] = [newKey(), newKey()];

  it('chiffre différemment à chaque fois et relit le texte', () => {
    const cipher = createCipher(first);
    const [a, b] = [cipher.encrypt('Salut 👋', 'c'), cipher.encrypt('Salut 👋', 'c')];
    expect(a).not.toBe(b);
    expect(cipher.decrypt(a, 'c')).toBe('Salut 👋');
  });

  it('refuse un message altéré, déplacé ou dont la clé a disparu', () => {
    const cipher = createCipher(first);
    const payload = cipher.encrypt('secret', 'conversation-1');
    expect(cipher.decrypt(payload, 'conversation-2')).toBeNull();
    expect(cipher.decrypt(payload.replace(/.{4}$/, 'AAAA'), 'conversation-1')).toBeNull();
    expect(createCipher(second).decrypt(payload, 'conversation-1')).toBeNull();
  });

  it('relit les anciens messages après une rotation de clé', () => {
    const old = createCipher(first).encrypt('ancien', 'c');
    const rotated = createCipher(`${second}, ${first}`);
    expect(rotated.decrypt(old, 'c')).toBe('ancien');
    expect(createCipher(second).decrypt(rotated.encrypt('nouveau', 'c'), 'c')).toBe('nouveau');
  });

  it.each([undefined, '', 'trop-court', `${newKey()},abc`])('refuse de démarrer sans clé valide : %s', (value) => {
    expect(() => createCipher(value)).toThrow('MESSAGE_KEYS');
  });
});

it('createThrottle limite par clé puis repart après la fenêtre', () => {
  jest.useFakeTimers();
  const allow = createThrottle(2, 1000);
  expect([allow('a'), allow('a'), allow('a'), allow('b')]).toEqual([true, true, false, true]);
  jest.advanceTimersByTime(1001);
  expect(allow('a')).toBe(true);
  jest.useRealTimers();
});

describe('messagerie', () => {
  let server; let io; let url; let sockets;
  let lea; let thomas; let eve; let matching; let leaTrip; let thomasTrip;

  const member = (name) => User.create({ name, email: `${name}@test.com`.toLowerCase(), password: 'x', role: 'Voyageur', avatar_initials: 'XX', interests: ['Tech'] });
  const trip = (owner, start, end) => Trip.create({ owner, destination: 'Lyon', destinationKey: 'lyon', startDate: fromDay(inDays(start)), endDate: fromDay(inDays(end)) });
  const api = (user, method, path, body) => request(app)[method](`/api${path}`).set('Authorization', `Bearer ${signAccessToken(user)}`).send(body);
  const history = async (user, query = '') => (await api(user, 'get', `/matchings/${matching._id}/messages${query}`)).body;

  const open = (token) => new Promise((resolve, reject) => {
    const socket = connect(url, { auth: { token }, reconnection: false, forceNew: true });
    sockets.push(socket);
    socket.on('connect', () => resolve(socket));
    socket.on('connect_error', reject);
  });
  const join = (user) => open(signAccessToken(user));
  const next = (socket, event) => new Promise((resolve) => socket.once(event, resolve));
  const send = (socket, text = 'Bonjour', extra = {}) =>
    socket.emitWithAck('message', { matchingId: matching.id, text, clientId: randomUUID(), ...extra });

  beforeEach(async () => {
    jest.clearAllMocks();
    sockets = [];
    server = http.createServer(app);
    io = attachRealtime(server);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    url = `http://127.0.0.1:${server.address().port}`;
    [lea, thomas, eve] = await Promise.all(['Léa', 'Thomas', 'Eve'].map(member));
    [leaTrip, thomasTrip] = await Promise.all([trip(lea._id, 0, 5), trip(thomas._id, 0, 9)]);
    matching = await Matching.create({
      key: 'k', requester: lea._id, recipient: thomas._id, requesterTrip: leaTrip._id, recipientTrip: thomasTrip._id,
      city: 'Lyon', startDate: fromDay(today()), endDate: fromDay(inDays(5)), score: 70, status: 'accepted',
    });
  });

  afterEach(async () => {
    sockets.forEach((socket) => socket.disconnect());
    await io.close();
  });

  it('remet un message chiffré en base, en moins de 500 ms', async () => {
    const [a, b] = await Promise.all([join(lea), join(thomas)]);
    const received = next(b, 'message');
    const start = Date.now();
    const ack = await send(a, '  On se retrouve au marché ?  ');
    const event = await received;
    expect(Date.now() - start).toBeLessThan(500);
    expect(ack).toMatchObject({ ok: true, message: { text: 'On se retrouve au marché ?', senderId: lea.id, readAt: null } });
    expect(event).toMatchObject({ matchingId: matching.id, message: { id: ack.message.id, text: 'On se retrouve au marché ?' } });

    const stored = await Message.findOne().lean();
    expect(JSON.stringify(stored)).not.toContain('marché');
    expect((await history(thomas)).messages).toHaveLength(1);
    expect(mailer.sendNewMessage).not.toHaveBeenCalled(); // destinataire connecté
  });

  it('refuse un token absent, invalide, expiré ou d’un compte supprimé', async () => {
    const expired = jwt.sign({ id: lea.id }, process.env.JWT_SECRET, { expiresIn: -1 });
    const deleted = signAccessToken(eve);
    await User.deleteOne({ _id: eve._id });
    for (const token of [undefined, 'faux', expired, deleted]) {
      await expect(open(token)).rejects.toMatchObject({ data: { code: 'TOKEN_INVALID' } });
    }
  });

  it('coupe la connexion quand le token expire', async () => {
    const socket = await open(jwt.sign({ id: lea.id }, process.env.JWT_SECRET, { expiresIn: 1 }));
    expect(await next(socket, 'disconnect')).toBe('io server disconnect');
  });

  it('limite le nombre de connexions par membre', async () => {
    for (let i = 0; i < 10; i++) {await join(lea);}
    await expect(join(lea)).rejects.toMatchObject({ data: { code: 'TOO_MANY_CONNECTIONS' } });
  });

  it('applique cette limite à des ouvertures simultanées', async () => {
    await Promise.allSettled(Array.from({ length: 15 }, () => join(lea)));
    await new Promise((resolve) => { setTimeout(resolve, 100); });
    expect(sockets.filter(({ connected }) => connected)).toHaveLength(10);
  });

  it('ferme la conversation à un tiers, sans rien lui diffuser', async () => {
    const [a, b, intruder] = await Promise.all([join(lea), join(thomas), join(eve)]);
    const leaked = jest.fn();
    intruder.onAny(leaked);
    const received = next(b, 'message');
    await send(a);
    await received;
    for (const event of ['message', 'typing', 'read']) {
      const extra = event === 'message' ? { text: 'x', clientId: randomUUID() } : {};
      expect((await intruder.emitWithAck(event, { matchingId: matching.id, ...extra })).code).toBe('CONVERSATION_NOT_FOUND');
    }
    expect((await history(eve)).code).toBe('CONVERSATION_NOT_FOUND');
    expect(leaked).not.toHaveBeenCalled();
    expect(await Message.countDocuments()).toBe(1);
  });

  it.each(['pending', 'declined'])('reste fermée si la demande est « %s »', async (status) => {
    await Matching.updateOne({ _id: matching._id }, { status });
    expect((await send(await join(lea))).code).toBe('CONVERSATION_NOT_FOUND');
    expect((await history(lea)).code).toBe('CONVERSATION_NOT_FOUND');
  });

  it('refuse les messages vides, trop longs ou mal formés', async () => {
    const socket = await join(lea);
    for (const [text, extra] of [['   '], ['a'.repeat(1001)], [42], ['ok', { clientId: 'x' }], ['ok', { matchingId: { $ne: null } }], ['ok', { sender: eve.id }]]) {
      expect((await send(socket, text, extra)).code).toBe('VALIDATION_ERROR');
    }
    socket.emit('message'); // ni contenu ni accusé de réception : le serveur ne tombe pas
    expect((await send(socket)).ok).toBe(true);
  });

  it('ne crée pas de doublon quand un message est renvoyé', async () => {
    const socket = await join(lea);
    const clientId = randomUUID();
    const [first, again] = await Promise.all([send(socket, 'Salut', { clientId }), send(socket, 'Salut', { clientId })]);
    expect(again.message.id).toBe(first.message.id);
    expect(await Message.countDocuments()).toBe(1);
  });

  it('limite le débit d’envoi', async () => {
    const socket = await join(lea);
    const replies = await Promise.all(Array.from({ length: 31 }, () => send(socket)));
    expect(replies.filter(({ ok }) => ok)).toHaveLength(30);
    expect(replies.find(({ ok }) => !ok).code).toBe('RATE_LIMITED');
  });

  it('signale la saisie et la lecture', async () => {
    const [a, b] = await Promise.all([join(lea), join(thomas)]);
    const typing = next(b, 'typing');
    a.emit('typing', { matchingId: matching.id });
    expect(await typing).toEqual({ matchingId: matching.id });

    await send(a);
    const unread = async () => (await api(thomas, 'get', '/matchings')).body[0].conversation;
    expect(await unread()).toEqual({ unread: 1, archived: false });
    expect((await api(lea, 'get', '/matchings')).body[0].conversation.unread).toBe(0);
    const read = next(a, 'read');
    await b.emitWithAck('read', { matchingId: matching.id });
    expect((await read).matchingId).toBe(matching.id);
    expect((await unread()).unread).toBe(0);
    expect((await history(lea)).messages[0].readAt).not.toBeNull();
  });

  it('prévient par email un destinataire absent, une seule fois jusqu’à sa lecture', async () => {
    const socket = await join(lea);
    await send(socket);
    await send(socket);
    await new Promise((resolve) => { setTimeout(resolve, 100); });
    expect(mailer.sendNewMessage).toHaveBeenCalledTimes(1);
    expect(mailer.sendNewMessage.mock.calls[0][0].email).toBe('thomas@test.com');
  });

  it('pagine l’historique du plus ancien au plus récent', async () => {
    const socket = await join(lea);
    await send(socket, 'premier');
    const { sender, body, endDate } = await Message.findOne().lean();
    await Message.insertMany(Array.from({ length: 50 }, () => ({ matching: matching._id, sender, body, endDate, clientId: randomUUID() })));
    const latest = await history(thomas);
    expect(latest).toMatchObject({ hasMore: true, contact: { city: 'Lyon', person: { firstName: 'Léa' } } });
    expect(latest.messages).toHaveLength(50);
    const older = await history(thomas, `?before=${latest.messages[0].id}`);
    expect(older).toMatchObject({ hasMore: false, messages: [{ text: 'premier' }] });
    expect((await history(thomas, '?before=abc')).code).toBe('VALIDATION_ERROR');
  });

  it('passe en lecture seule après le séjour', async () => {
    const socket = await join(lea);
    await send(socket);
    await Matching.updateOne({ _id: matching._id }, { endDate: fromDay(inDays(-1)) });
    expect((await send(socket)).ok).toBe(true); // marge d'un jour pour les fuseaux horaires
    await Matching.updateOne({ _id: matching._id }, { endDate: fromDay(inDays(-2)) });
    expect((await send(socket)).code).toBe('CONVERSATION_ARCHIVED');
    const { contact, messages } = await history(lea);
    expect(contact.conversation.archived).toBe(true);
    expect(messages).toHaveLength(2);
  });

  it('garde les jours convenus quand un voyage change, sans révéler ceux de l’autre', async () => {
    await send(await join(lea));
    const edit = (change) => api(lea, 'put', `/trips/${leaTrip._id}`, { destination: 'Lyon', startDate: today(), endDate: inDays(20), ...change });
    const ends = async () => [await Matching.findOne(), await Message.findOne()].map(({ endDate }) => endDate.toISOString().slice(0, 10));
    for (const change of [{}, { endDate: inDays(1) }, { destination: 'Porto' }]) {
      expect((await edit(change)).status).toBe(200);
      expect(await ends()).toEqual([inDays(5), inDays(5)]); // Thomas reste jusqu'au jour 9
    }
    expect((await history(lea)).contact.endDate).toBe(inDays(5));
  });

  it('efface la conversation avec le voyage', async () => {
    const socket = await join(lea);
    await send(socket);
    await api(thomas, 'delete', `/trips/${thomasTrip._id}`);
    expect(await Message.countDocuments()).toBe(0);
    expect((await send(socket)).code).toBe('CONVERSATION_NOT_FOUND');
  });

  it('est supprimée par MongoDB 30 jours après le séjour', async () => {
    await Message.syncIndexes();
    const ttl = (await Message.collection.indexes()).find((index) => index.expireAfterSeconds !== undefined);
    expect(ttl).toMatchObject({ key: { endDate: 1 }, expireAfterSeconds: 30 * 24 * 3600 });
  });

  it('répond proprement à une erreur interne', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(Message, 'create').mockRejectedValueOnce(new Error('panne'));
    expect(await send(await join(lea))).toEqual({ ok: false, code: 'INTERNAL_ERROR', message: 'Erreur serveur' });
    jest.restoreAllMocks();
  });
});
