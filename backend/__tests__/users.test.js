const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const app = require('../app');
const User = require('../models/User');

const bearer = (user, options) => `Bearer ${jwt.sign({ id: user._id.toString(), role: user.role }, process.env.JWT_SECRET, options)}`;
const PREFERENCES = { timeSlots: ['Soirée'], activityTypes: ['Café & discussion'], groupSize: 'En duo' };

describe('/api/users', () => {
  let user;
  beforeEach(async () => { user = await User.findOne({ email: 'user@user.com' }); });

  const patch = (body, as = user) => request(app).patch('/api/users/me').set('Authorization', bearer(as)).send(body);

  const getUser = (id) => request(app).get(`/api/users/${id}`).set('Authorization', bearer(user));

  it('retourne un profil public sans données privées', async () => {
    await patch({ preferences: PREFERENCES });
    expect((await request(app).get(`/api/users/${user._id}`)).status).toBe(401);
    const res = await getUser(user._id);
    expect(res.status).toBe(200);
    expect(res.body.name).toBe(user.name);
    ['email', 'password', 'preferences', 'consents', 'local'].forEach((field) => expect(res.body[field]).toBeUndefined());
  });

  it('distingue identifiant invalide et profil inconnu', async () => {
    expect((await getUser('abc')).status).toBe(400);
    expect((await getUser(new mongoose.Types.ObjectId())).status).toBe(404);
  });

  it('retourne le profil courant', async () => {
    const res = await request(app).get('/api/users/me').set('Authorization', bearer(user));
    expect(res.body).toMatchObject({ email: 'user@user.com', onboardingCompleted: false, hasConsented: false });
    expect(res.body.password).toBeUndefined();
  });

  it('refuse un token absent, malformé, expiré ou d’un autre algorithme', async () => {
    const none = `Bearer ${jwt.sign({ id: user._id.toString(), role: 'Admin' }, null, { algorithm: 'none' })}`;
    for (const header of ['', 'Invalide', 'Bearer xxx', bearer(user, { expiresIn: -1 }), none]) {
      expect((await request(app).get('/api/users/me').set('Authorization', header)).status).toBe(401);
    }
  });

  it('enregistre l’onboarding étape par étape', async () => {
    expect((await patch({ role: 'Local' })).body.role).toBe('Local');
    await patch({ interests: ['Tech', 'Lecture', 'Tech'] });
    await patch({ preferences: PREFERENCES });
    const res = await patch({ bio: ' J’aime <3 <script>alert(1)</script> ', consent: true, completeOnboarding: true });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      role: 'Local', interests: ['Tech', 'Lecture'], preferences: PREFERENCES, hasConsented: true, onboardingCompleted: true,
    });
    expect(res.body.bio).toBe('J’aime <3 script>alert(1)/script>');
  });

  it('enregistre la ville et les jours d’un local, qui peut se mettre en pause', async () => {
    const local = { city: 'barcelona', weekdays: ['Samedi'], paused: false };
    expect((await patch({ local })).body.code).toBe('LOCALS_ONLY');
    expect((await patch({ role: 'Local', local })).body.local).toEqual({ ...local, city: 'Barcelone' });
    expect((await patch({ local: { ...local, paused: true } })).body.local.paused).toBe(true);
    expect((await User.findById(user._id)).local.cityKey).toBe('barcelone');
    expect((await patch({ local: { ...local, weekdays: [] } })).status).toBe(400);
    expect((await patch({ local: { ...local, city: '?!' } })).status).toBe(400);
  });

  it('refuse de terminer un onboarding incomplet et liste ce qui manque', async () => {
    await User.updateOne({ _id: user._id }, { interests: ['Ancien intérêt libre'] });
    const res = await patch({ completeOnboarding: true });
    expect(res.status).toBe(422);
    expect(res.body.details).toEqual(['interests', 'preferences', 'consent']);
    expect((await User.findById(user._id)).onboardingCompletedAt).toBeUndefined();
  });

  it.each([
    { role: 'Admin' },
    { interests: ['Inconnu'] },
    { interests: [] },
    { preferences: { ...PREFERENCES, groupSize: 'Foule' } },
    { bio: 'x'.repeat(501) },
    { name: '  ' },
    { email: 'autre@test.com' },
    { emailVerifiedAt: '2026-01-01' },
  ])('refuse %j', async (body) => {
    expect((await patch(body)).status).toBe(400);
  });

  it('neutralise les balises imbriquées et rejette vite un texte démesuré', async () => {
    expect((await patch({ bio: '<<<img src=x>' })).body.bio).toBe('img src=x>');
    const start = Date.now();
    expect((await patch({ bio: '<'.repeat(45_000) })).status).toBe(400);
    expect(Date.now() - start).toBeLessThan(500);
  });

  it('met à jour les initiales avec le nom', async () => {
    expect((await patch({ name: 'Zoé Petit' })).body.avatar_initials).toBe('ZP');
  });

  it('ne laisse pas un administrateur changer de rôle', async () => {
    const admin = await User.findOne({ role: 'Admin' });
    expect((await patch({ role: 'Local' }, admin)).status).toBe(403);
  });

  it('répond 404 si le compte n’existe plus', async () => {
    await User.deleteOne({ _id: user._id });
    expect((await patch({ bio: 'x' })).status).toBe(404);
    expect((await request(app).get('/api/users/me').set('Authorization', bearer(user))).status).toBe(404);
  });
});
