const request = require('supertest');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

jest.mock('../services/mailer', () => ({
  sendContactRequest: jest.fn().mockResolvedValue(),
  sendContactAccepted: jest.fn().mockResolvedValue(),
}));

const app = require('../app');
const mailer = require('../services/mailer');
const User = require('../models/User');
const Trip = require('../models/Trip');
const ContactAttempt = require('../models/ContactAttempt');
const Matching = require('../models/Matching');
const { scoreMatch } = require('../services/scoring');
const { commonWeekdays } = require('../services/matching');
const { WEEKDAYS } = require('../constants/profile');
const { buildCoreUsers } = require('../db/factories/userFactory');
const { buildTrips } = require('../db/factories/tripFactory');
const { today, addDays, fromDay } = require('../lib/dates');

const inDays = (count) => addDays(today(), count);
const PREFERENCES = { timeSlots: ['Soirée'], activityTypes: ['Repas'], groupSize: 'En duo' };
const profile = (change) => ({ role: 'Voyageur', interests: ['Gastronomie', 'Street art'], preferences: PREFERENCES, ...change });

describe('scoreMatch', () => {
  it.each([
    ['local identique', profile({ role: 'Local' }), 100],
    ['voyageur identique', profile(), 93],
    ['rien en commun', profile({ interests: ['Tech'], preferences: { timeSlots: ['Matin'], activityTypes: ['Sortie nature'], groupSize: 'Grand groupe' } }), 8],
    ['un intérêt sur deux', profile({ interests: ['Gastronomie', 'Tech'] }), 63],
    ['tout coché n’avantage pas', profile({ interests: ['Gastronomie', 'Street art', 'Tech', 'Sport', 'Lecture', 'Musées'] }), 63],
  ])('%s', (_label, candidate, score) => expect(scoreMatch(profile(), candidate)).toBe(score));

  it('ne dépend pas de l’ordre entre deux voyageurs', () => {
    const other = profile({ interests: ['Gastronomie', 'Tech', 'Sport'] });
    expect(scoreMatch(profile(), other)).toBe(scoreMatch(other, profile()));
  });
});

it('commonWeekdays ne garde que les jours du séjour', () => {
  const weekend = { startDate: '2027-01-02', endDate: '2027-01-03' }; // samedi et dimanche
  expect(commonWeekdays(weekend, ['Lundi', 'Dimanche'])).toEqual(['Dimanche']);
  expect(commonWeekdays({ ...weekend, endDate: '2027-06-01' }, WEEKDAYS)).toEqual(WEEKDAYS);
});

describe('Matching', () => {
  let lea; let leaTrip; let thomas; let thomasTrip; let amina;

  const as = (user) => (method, path, body) => request(app)[method](`/api${path}`)
    .set('Authorization', `Bearer ${jwt.sign({ id: user._id.toString(), role: user.role }, process.env.JWT_SECRET)}`).send(body);
  const member = (name, change) => User.create({
    ...profile(), name, email: `${name.split(' ')[0].toLowerCase()}@test.com`, avatar_initials: 'XX',
    emailVerifiedAt: new Date(), onboardingCompletedAt: new Date(), ...change,
  });
  const travel = (owner, start, end, city = 'Barcelone') => Trip.create({
    owner: owner._id, destination: city, destinationKey: city.toLowerCase(), startDate: fromDay(inDays(start)), endDate: fromDay(inDays(end)),
  });
  const suggestions = async (user = lea, trip = leaTrip) => (await as(user)('get', `/trips/${trip._id}/matches`)).body;
  const names = async (...args) => (await suggestions(...args)).map(({ person }) => person.firstName);
  const ask = (other, user = lea, trip = leaTrip) => as(user)('post', '/matchings', { tripId: trip._id, userId: other._id });

  beforeEach(async () => {
    jest.clearAllMocks();
    lea = await member('Léa Martin', { email: 'lea@test.com' });
    thomas = await member('Thomas Renard');
    amina = await member('Amina Lopez', { role: 'Local', local: { city: 'Barcelone', cityKey: 'barcelone', weekdays: WEEKDAYS, paused: false } });
    leaTrip = await travel(lea, 10, 14);
    thomasTrip = await travel(thomas, 12, 30);
  });

  describe('suggestions', () => {
    it('trie par score et ne révèle que le nécessaire', async () => {
      const [first, second] = await suggestions();
      expect(first).toMatchObject({ score: 100, weekdays: expect.any(Array), contact: null });
      expect(second).toEqual({
        person: { id: thomas._id.toString(), firstName: 'Thomas', avatar_initials: 'XX', role: 'Voyageur', bio: '', interests: ['Gastronomie', 'Street art'] },
        score: 93, sharedInterests: ['Gastronomie', 'Street art'], weekdays: null, contact: null,
      });
      expect(JSON.stringify([first, second])).not.toMatch(/Renard|Lopez|@test\.com/);
      expect(JSON.stringify([first, second])).not.toMatch(/\d{4}-\d{2}-\d{2}/); // aucune date avant accord
    });

    it.each([
      ['autre ville', () => Trip.updateOne({ _id: thomasTrip._id }, { destinationKey: 'lyon' })],
      ['dates disjointes', () => Trip.updateOne({ _id: thomasTrip._id }, { startDate: fromDay(inDays(15)) })],
      ['aucun intérêt commun', () => User.updateOne({ _id: thomas._id }, { interests: ['Tech'] })],
      ['score sous 40', () => User.updateOne({ _id: thomas._id }, {
        interests: ['Gastronomie', 'Tech', 'Sport', 'Lecture', 'Musées', 'Randonnée'], preferences: { timeSlots: ['Matin'], activityTypes: ['Sortie nature'], groupSize: 'Grand groupe' } })],
      ['email non confirmé', () => User.updateOne({ _id: thomas._id }, { $unset: { emailVerifiedAt: 1 } })],
      ['profil incomplet', () => User.updateOne({ _id: thomas._id }, { $unset: { onboardingCompletedAt: 1 } })],
      ['devenu local ailleurs', () => User.updateOne({ _id: thomas._id }, { role: 'Local' })],
      ['compte supprimé', () => User.deleteOne({ _id: thomas._id })],
    ])('écarte un voyageur : %s', async (_label, change) => {
      await change();
      expect(await names()).toEqual(['Amina']);
    });

    it.each([
      ['autre ville', { 'local.cityKey': 'lyon' }],
      ['en pause', { 'local.paused': true }],
      ['aucun jour', { 'local.weekdays': [] }],
      ['email non confirmé', { emailVerifiedAt: null }],
    ])('écarte un local : %s', async (_label, change) => {
      await User.updateOne({ _id: amina._id }, change);
      expect(await names()).toEqual(['Thomas']);
    });

    it('ne propose une personne qu’une fois et jamais soi-même', async () => {
      await travel(thomas, 10, 11);
      expect((await names()).sort()).toEqual(['Amina', 'Thomas']);
    });

    it('ne propose rien pour un séjour terminé, ni à un voyageur devenu local', async () => {
      expect(await suggestions(lea, await travel(lea, -9, -5))).toEqual([]);
      await User.updateOne({ _id: lea._id }, { role: 'Local' });
      expect(await suggestions()).toEqual([]);
    });

    it('ignore les jours passés d’un séjour en cours', async () => {
      const current = await travel(lea, -5, 2, 'Lyon');
      await travel(thomas, -5, -1, 'Lyon');
      await User.updateOne({ _id: amina._id }, { 'local.cityKey': 'lyon' });
      const matches = await suggestions(lea, current);
      expect(matches.map(({ person }) => person.firstName)).toEqual(['Amina']);
      await ask(amina, lea, current);
      expect((await as(amina)('get', '/matchings')).body[0].startDate).toBe(today());
    });

    it('donne au moins trois suggestions sur le voyage de démonstration (critère J4)', async () => {
      await User.deleteMany({});
      const users = await User.insertMany(await buildCoreUsers());
      const trips = await Trip.insertMany(buildTrips(users.filter(({ role }) => role === 'Voyageur')));
      const alice = users.find(({ email }) => email === 'alice@example.com');
      expect(await names(alice, trips.find(({ owner }) => owner.equals(alice._id)))).toEqual(expect.arrayContaining(['Amina', 'Léa', 'Thomas']));
    });

    it('refuse le voyage d’un autre', async () => {
      expect((await as(thomas)('get', `/trips/${leaTrip._id}/matches`)).status).toBe(404);
    });
  });

  describe('demandes de contact', () => {
    it('envoie une demande, visible des deux côtés, puis acceptée', async () => {
      const sent = await ask(thomas);
      expect(sent.status).toBe(201);
      expect(sent.body).toMatchObject({ direction: 'sent', status: 'pending', score: 93, city: 'Barcelone', startDate: null, endDate: null, person: { firstName: 'Thomas' } });
      expect(mailer.sendContactRequest.mock.calls[0][0].email).toBe('thomas@test.com');
      expect((await suggestions()).find(({ person }) => person.firstName === 'Thomas').contact).toEqual({ status: 'pending', direction: 'sent' });
      expect((await suggestions(thomas, thomasTrip))[0].contact).toBeNull();
      expect((await suggestions(thomas, thomasTrip)).find(({ person }) => person.firstName === 'Léa').contact.direction).toBe('received');

      const [received] = (await as(thomas)('get', '/matchings')).body;
      expect(received).toMatchObject({ direction: 'received', startDate: inDays(12), endDate: inDays(14), person: { firstName: 'Léa' } });
      const accepted = await as(thomas)('patch', `/matchings/${received.id}`, { status: 'accepted' });
      expect(accepted.body.status).toBe('accepted');
      expect((await as(lea)('get', '/matchings')).body[0]).toMatchObject({ startDate: inDays(12), endDate: inDays(14) });
      expect(mailer.sendContactAccepted.mock.calls[0][0].email).toBe('lea@test.com');
      expect((await as(thomas)('patch', `/matchings/${received.id}`, { status: 'declined' })).status).toBe(404);
    });

    it('seul le destinataire peut répondre', async () => {
      const { id } = (await ask(thomas)).body;
      for (const user of [lea, amina]) {
        expect((await as(user)('patch', `/matchings/${id}`, { status: 'accepted' })).status).toBe(404);
      }
      expect((await as(amina)('get', '/matchings')).body).toEqual([]);
      expect((await as(thomas)('patch', `/matchings/${id}`, { status: 'pending' })).status).toBe(400);
      expect((await request(app).get('/api/matchings')).status).toBe(401);
    });

    it('exige un email confirmé', async () => {
      await User.updateOne({ _id: lea._id }, { $unset: { emailVerifiedAt: 1 } });
      expect((await ask(thomas)).body.code).toBe('EMAIL_UNVERIFIED');
      expect((await suggestions()).code).toBe('EMAIL_UNVERIFIED');
    });

    it('refuse un profil non proposé, soi-même ou le voyage d’un autre', async () => {
      const stranger = await member('Zoé Petit');
      expect((await ask(stranger)).body.code).toBe('MATCH_NOT_FOUND');
      expect((await ask(lea)).body.code).toBe('MATCH_NOT_FOUND');
      expect((await ask(amina, lea, thomasTrip)).body.code).toBe('TRIP_NOT_FOUND');
      expect(await Matching.countDocuments()).toBe(0);
    });

    it('ne crée qu’une demande, même si les deux se contactent en même temps', async () => {
      const results = await Promise.all([ask(thomas), ask(lea, thomas, thomasTrip)]);
      expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
      expect((await ask(thomas)).body.code).toBe('ALREADY_REQUESTED');
    });

    it('après un refus, ne permet plus de redemander, même avec un nouveau voyage', async () => {
      const { id } = (await ask(thomas)).body;
      await as(thomas)('patch', `/matchings/${id}`, { status: 'declined' });
      expect(mailer.sendContactAccepted).not.toHaveBeenCalled();
      expect(await names()).toEqual(['Amina']);

      await as(lea)('delete', `/trips/${leaTrip._id}`);
      const again = await travel(lea, 10, 14);
      expect((await ask(thomas, lea, again)).body.code).toBe('MATCH_NOT_FOUND');
    });

    it('limite le nombre de demandes en attente', async () => {
      await Matching.insertMany(Array.from({ length: 20 }, (_, i) => ({
        key: `k${i}`, requester: lea._id, recipient: amina._id, requesterTrip: thomasTrip._id, city: 'x', startDate: new Date(), endDate: fromDay(inDays(3)), score: 50,
      })));
      expect((await ask(thomas)).status).toBe(429);
    });

    it('supprimer et recréer le voyage ne permet pas de relancer la même personne', async () => {
      await ask(thomas);
      await as(lea)('delete', `/trips/${leaTrip._id}`);
      const again = await travel(lea, 10, 14);
      expect((await ask(thomas, lea, again)).body.code).toBe('RECENTLY_REQUESTED');
      expect(mailer.sendContactRequest).toHaveBeenCalledTimes(1);
      expect((await ask(amina, lea, again)).status).toBe(201);
    });

    it('limite les demandes par jour, même supprimées entre-temps', async () => {
      await ContactAttempt.insertMany(Array.from({ length: 19 }, () => ({ requester: lea._id, recipient: new mongoose.Types.ObjectId() })));
      const statuses = (await Promise.all([ask(thomas), ask(amina)])).map(({ status }) => status);
      expect(statuses).toContain(429);
      expect(await Matching.countDocuments()).toBeLessThanOrEqual(1);
      await ContactAttempt.updateMany({}, { createdAt: new Date(Date.now() - 25 * 3600 * 1000) });
      expect((await ask(await member('Zoé Petit', { role: 'Local', local: { city: 'Barcelone', cityKey: 'barcelone', weekdays: WEEKDAYS, paused: false } }))).status).toBe(201);
    });

    it('ne peut plus être acceptée une fois les dates passées', async () => {
      const { id } = (await ask(thomas)).body;
      await Matching.updateOne({ _id: id }, { endDate: fromDay(inDays(-1)) });
      expect((await as(thomas)('patch', `/matchings/${id}`, { status: 'accepted' })).status).toBe(404);
    });

    it('réussit même si l’email ne part pas', async () => {
      jest.spyOn(console, 'error').mockImplementation(() => {});
      mailer.sendContactRequest.mockRejectedValueOnce(new Error('SMTP'));
      expect((await ask(thomas)).status).toBe(201);
      console.error.mockRestore();
    });
  });

  describe('cohérence avec les voyages et profils', () => {
    const edit = (change) => as(lea)('put', `/trips/${leaTrip._id}`, { destination: 'Barcelone', startDate: inDays(10), endDate: inDays(14), ...change });

    it('suit les nouvelles dates tant que la rencontre reste possible', async () => {
      await ask(thomas);
      await ask(amina);
      await edit({ endDate: inDays(20) });
      const dates = async (user) => (await as(user)('get', '/matchings')).body.map(({ startDate, endDate }) => [startDate, endDate]);
      expect(await dates(amina)).toEqual([[inDays(10), inDays(20)]]);
      expect(await dates(thomas)).toEqual([[inDays(12), inDays(20)]]);
    });

    it('le destinataire ne découvre pas d’autres jours en allongeant son séjour', async () => {
      await ask(thomas);
      const move = (start, end) => as(thomas)('put', `/trips/${thomasTrip._id}`, { destination: 'Barcelone', startDate: inDays(start), endDate: inDays(end) });
      const received = async () => (await as(thomas)('get', '/matchings')).body.map(({ startDate, endDate }) => [startDate, endDate]);
      await move(1, 60);
      expect(await received()).toEqual([[inDays(12), inDays(14)]]);
      await edit({ startDate: inDays(9), endDate: inDays(15) }); // Léa modifie à son tour
      expect(await received()).toEqual([[inDays(12), inDays(15)]]);
      await move(1, 13);
      expect(await received()).toEqual([[inDays(12), inDays(13)]]);
      await move(1, 11); // encore des jours communs avec Léa, mais hors des jours de la demande
      expect(await received()).toEqual([]);
    });

    it.each([[{ destination: 'Lyon' }, 0], [{ endDate: inDays(11) }, 1]])('retire les demandes devenues impossibles : %j', async (change, left) => {
      await ask(thomas);
      await ask(amina);
      await edit(change);
      expect((await as(lea)('get', '/matchings')).body).toHaveLength(left);
    });

    it('garde un contact accepté quand le voyage change', async () => {
      const { id } = (await ask(thomas)).body;
      await as(thomas)('patch', `/matchings/${id}`, { status: 'accepted' });
      await edit({ destination: 'Lyon' });
      expect(await Matching.exists({ _id: id })).toBeTruthy();
    });

    it('supprime les demandes avec le voyage', async () => {
      await ask(thomas);
      await as(thomas)('delete', `/trips/${thomasTrip._id}`);
      expect(await Matching.countDocuments()).toBe(0);
    });

    it('retire les demandes reçues par un local qui change de ville, pas en pause', async () => {
      await ask(amina);
      const move = (city, paused) => as(amina)('patch', '/users/me', { local: { city, weekdays: WEEKDAYS, paused } });
      await move('Barcelone', true);
      expect(await Matching.countDocuments()).toBe(1);
      await move('Lyon', false);
      expect(await Matching.countDocuments()).toBe(0);
    });

    it('masque les demandes d’un compte supprimé', async () => {
      await ask(thomas);
      await User.deleteOne({ _id: thomas._id });
      expect((await as(lea)('get', '/matchings')).body).toEqual([]);
    });
  });
});
