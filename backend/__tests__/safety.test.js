const request = require('supertest');

jest.mock('../services/mailer', () => ({
  sendContactRequest: jest.fn().mockResolvedValue(),
  sendContactAccepted: jest.fn().mockResolvedValue(),
}));

const app = require('../app');
const Block = require('../models/Block');
const Matching = require('../models/Matching');
const Message = require('../models/Message');
const Report = require('../models/Report');
const Trip = require('../models/Trip');
const User = require('../models/User');
const { signAccessToken } = require('../middleware/auth');
const { findConversation } = require('../services/messages');
const { today, addDays, fromDay } = require('../lib/dates');

describe('blocage et signalement', () => {
  let lea; let thomas; let eve; let leaTrip; let thomasTrip;

  const api = (user, method, path, body) => request(app)[method](`/api${path}`).set('Authorization', `Bearer ${signAccessToken(user)}`).send(body);
  const member = (name) => User.create({
    name, email: `${name}@test.com`.toLowerCase(), password: 'x', role: 'Voyageur', avatar_initials: 'XX', interests: ['Tech'],
    preferences: { timeSlots: ['Soirée'], activityTypes: ['Repas'], groupSize: 'En duo' },
    emailVerifiedAt: new Date(), onboardingCompletedAt: new Date(),
  });
  const travel = (owner) => Trip.create({
    owner: owner._id, destination: 'Lyon', destinationKey: 'lyon', startDate: fromDay(today()), endDate: fromDay(addDays(today(), 5)),
  });
  const contact = (status) => Matching.create({
    key: 'k', requester: lea._id, recipient: thomas._id, requesterTrip: leaTrip._id, recipientTrip: thomasTrip._id,
    city: 'Lyon', startDate: fromDay(today()), endDate: fromDay(addDays(today(), 5)), score: 70, status,
  });
  const block = (user, other) => api(user, 'post', `/blocks/${other.id}`);
  const suggested = async (user, trip) => (await api(user, 'get', `/trips/${trip.id}/matches`)).body.map(({ person }) => person.firstName).sort();
  const report = (user, body) => api(user, 'post', '/reports', { userId: thomas.id, reason: 'Propos ou contenu déplacé', ...body });

  beforeEach(async () => {
    await Block.init();
    [lea, thomas, eve] = await Promise.all(['Léa', 'Thomas', 'Eve'].map(member));
    [leaTrip, thomasTrip] = await Promise.all([lea, thomas, eve].map(travel));
  });

  describe('POST /api/blocks/:userId', () => {
    it('retire les suggestions dans les deux sens, sans toucher aux autres', async () => {
      expect(await suggested(lea, leaTrip)).toEqual(['Eve', 'Thomas']);
      expect((await block(lea, thomas)).status).toBe(204);
      expect(await suggested(lea, leaTrip)).toEqual(['Eve']);
      expect(await suggested(thomas, thomasTrip)).toEqual(['Eve']);
      for (const [user, trip, other] of [[lea, leaTrip, thomas], [thomas, thomasTrip, lea]]) {
        expect((await api(user, 'post', '/matchings', { tripId: trip.id, userId: other.id })).body.code).toBe('MATCH_NOT_FOUND');
      }
    });

    it('ferme la conversation aux deux membres, sans effacer les messages', async () => {
      const matching = await contact('accepted');
      await Message.create({ matching: matching._id, sender: thomas._id, body: 'x', clientId: 'c', endDate: matching.endDate });
      await block(thomas, lea);
      for (const user of [lea, thomas]) {
        expect((await api(user, 'get', '/matchings')).body).toEqual([]);
        expect((await api(user, 'get', `/matchings/${matching.id}/messages`)).body.code).toBe('CONVERSATION_NOT_FOUND');
        // Contrôle commun à tous les événements Socket.IO.
        await expect(findConversation(matching.id, user.id)).rejects.toMatchObject({ code: 'CONVERSATION_NOT_FOUND' });
      }
      expect(await Message.countDocuments()).toBe(1);
    });

    it('supprime une demande en attente', async () => {
      await contact('pending');
      await block(thomas, lea);
      expect(await Matching.countDocuments()).toBe(0);
    });

    it('refuse d’accepter une demande arrivée pendant le blocage', async () => {
      await block(lea, thomas);
      const matching = await contact('pending');
      expect((await api(thomas, 'get', '/matchings')).body).toEqual([]);
      expect((await api(thomas, 'patch', `/matchings/${matching.id}`, { status: 'accepted' })).status).toBe(404);
    });

    it('ne crée qu’une entrée par paire, même en simultané', async () => {
      const replies = await Promise.all([block(lea, thomas), block(thomas, lea), block(lea, thomas)]);
      expect(replies.map(({ status }) => status)).toEqual([204, 204, 204]);
      expect(await Block.countDocuments()).toBe(1);
    });

    it('refuse soi-même, un inconnu, un identifiant invalide ou un visiteur', async () => {
      expect((await block(lea, lea)).body.code).toBe('SELF_TARGET');
      expect((await block(lea, { id: 'a'.repeat(24) })).status).toBe(404);
      expect((await block(lea, { id: 'abc' })).status).toBe(400);
      expect((await request(app).post(`/api/blocks/${thomas.id}`)).status).toBe(401);
    });
  });

  describe('POST /api/reports', () => {
    it('enregistre un signalement en attente, sans bloquer', async () => {
      const matching = await contact('accepted');
      const res = await report(lea, { matchingId: matching.id, details: ' <b>Insultes</b> ' });
      expect(res.status).toBe(201);
      expect(res.body).toEqual({ id: expect.any(String), status: 'pending' });
      const saved = await Report.findOne();
      expect(saved).toMatchObject({ reason: 'Propos ou contenu déplacé', status: 'pending' });
      expect([saved.author, saved.target, saved.matching].map(String)).toEqual([lea.id, thomas.id, matching.id]);
      expect(saved.details).toContain('Insultes');
      expect(saved.details).not.toContain('<b>');
      expect(await Block.countDocuments()).toBe(0);
    });

    it('bloque aussi sur demande, même au-delà de la limite quotidienne', async () => {
      await Report.insertMany(Array.from({ length: 10 }, () => ({ author: lea._id, target: eve._id, reason: 'Autre' })));
      expect((await report(lea, { block: true })).body.code).toBe('TOO_MANY_REPORTS');
      expect(await Report.countDocuments()).toBe(10);
      expect(await suggested(lea, leaTrip)).toEqual(['Eve']);
    });

    it('reste possible après avoir été bloqué', async () => {
      const matching = await contact('accepted');
      await block(thomas, lea);
      expect((await report(lea, { matchingId: matching.id })).status).toBe(201);
    });

    it('refuse le contact d’autres membres', async () => {
      const matching = await contact('accepted');
      expect((await report(eve, { matchingId: matching.id })).body.code).toBe('MATCHING_NOT_FOUND');
      expect(await Report.countDocuments()).toBe(0);
    });

    it.each([
      ['motif inconnu', { reason: 'x' }],
      ['« Autre » sans précision', { reason: 'Autre', details: '  ' }],
      ['texte trop long', { details: 'a'.repeat(1001) }],
      ['champ inattendu', { status: 'resolved' }],
    ])('refuse : %s', async (_label, body) => {
      expect((await report(lea, body)).body.code).toBe('VALIDATION_ERROR');
    });

    it('refuse de se signaler soi-même ou sans être connecté', async () => {
      expect((await report(thomas)).body.code).toBe('SELF_TARGET');
      expect((await request(app).post('/api/reports').send({})).status).toBe(401);
    });
  });
});
