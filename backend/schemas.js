const { z } = require('zod');
const { resolveCity } = require('./lib/cities');
const { daysBetween, today, addDays } = require('./lib/dates');
const { SELECTABLE_ROLES, INTERESTS, TIME_SLOTS, ACTIVITY_TYPES, GROUP_SIZES, WEEKDAYS } = require('./constants/profile');
const { REPORT_REASONS, OTHER_REASON, DECISIONS } = require('./constants/moderation');

// Neutralise les balises HTML (« <3 » reste intact) ; l'échappement à l'affichage reste assuré par React.
const stripTags = (value) => value.replace(/(?<!<)<+(?=[a-z/!?])/gi, '');
// Longueur vérifiée avant le nettoyage, pour ne jamais traiter un texte démesuré.
const text = (max, label) => z.string({ error: `${label} requis` }).trim()
  .max(max, `${label} : ${max} caractères maximum`).transform(stripTags).pipe(z.string().trim());

const email = z.string({ error: 'Email requis' }).trim().toLowerCase().max(254, 'Email invalide').pipe(z.email('Email invalide'));
const name = text(80, 'Nom').pipe(z.string().min(1, 'Nom requis'));
const newPassword = z.string({ error: 'Mot de passe requis' })
  .min(8, 'Le mot de passe doit faire au moins 8 caractères')
  // bcrypt ignore tout ce qui dépasse 72 octets.
  .refine((value) => Buffer.byteLength(value) <= 72, 'Le mot de passe est trop long');
const token = z.string({ error: 'Token requis' }).min(1, 'Token requis').max(200, 'Token invalide');
const consent = z.literal(true, { error: 'Vous devez accepter la politique de confidentialité' });

const choices = (values, label) => z.array(z.enum(values, { error: `${label} : choix inconnu` }))
  .min(1, `${label} : choisissez au moins une option`)
  .transform((list) => [...new Set(list)]);

const MAX_TRIP_DAYS = 180;
const city = text(80, 'Ville').refine((value) => resolveCity(value).key.length > 1, 'Indiquez une ville');
const day = (label) => z.iso.date({ error: `${label} invalide` });
const trip = z.strictObject({ destination: city, startDate: day('Date d’arrivée'), endDate: day('Date de départ') })
  .refine(({ startDate, endDate }) => endDate >= startDate, { path: ['endDate'], error: 'Le départ doit suivre l’arrivée' })
  .refine(({ startDate, endDate }) => daysBetween(startDate, endDate) <= MAX_TRIP_DAYS, { path: ['endDate'], error: `Un voyage dure ${MAX_TRIP_DAYS} jours au maximum` })
  .refine(({ startDate }) => startDate <= addDays(today(), 730), { path: ['startDate'], error: 'Choisissez une date dans les deux ans' });

const objectIdString = z.string({ error: 'Identifiant requis' }).regex(/^[a-f\d]{24}$/i, 'Identifiant invalide');

module.exports = {
  trip,
  createMatching: z.strictObject({ tripId: objectIdString, userId: objectIdString }),
  answerMatching: z.strictObject({ status: z.enum(['accepted', 'declined'], { error: 'Réponse inconnue' }) }),
  sendMessage: z.strictObject({
    matchingId: objectIdString,
    text: text(1000, 'Message').pipe(z.string().min(1, 'Écrivez un message')),
    clientId: z.uuid({ error: 'Identifiant de message invalide' }),
  }),
  conversationEvent: z.strictObject({ matchingId: objectIdString }),
  messagePage: z.object({ before: objectIdString.optional() }),
  register: z.object({ email, password: newPassword, name, consent }),
  login: z.object({ email, password: z.string({ error: 'Mot de passe requis' }).min(1, 'Mot de passe requis').max(200, 'Mot de passe invalide') }),
  google: z.object({ idToken: z.string({ error: 'idToken Google requis' }).min(1, 'idToken Google requis').max(5000, 'idToken invalide'), consent: z.boolean().optional() }),
  forgotPassword: z.object({ email }),
  resetPassword: z.object({ token, password: newPassword }),
  verifyEmail: z.object({ token }),
  updateProfile: z.strictObject({
    name: name.optional(),
    bio: text(500, 'Bio').optional(),
    role: z.enum(SELECTABLE_ROLES, { error: 'Rôle inconnu' }).optional(),
    interests: choices(INTERESTS, 'Centres d’intérêt').optional(),
    preferences: z.strictObject({
      timeSlots: choices(TIME_SLOTS, 'Horaires'),
      activityTypes: choices(ACTIVITY_TYPES, 'Activités'),
      groupSize: z.enum(GROUP_SIZES, { error: 'Taille de groupe requise' }),
    }).optional(),
    local: z.strictObject({ city, weekdays: choices(WEEKDAYS, 'Jours'), paused: z.boolean() }).optional(),
    consent: consent.optional(),
    completeOnboarding: z.literal(true).optional(),
  }),
  blockTarget: z.object({ userId: objectIdString }),
  createReport: z.strictObject({
    userId: objectIdString,
    matchingId: objectIdString.optional(),
    reason: z.enum(REPORT_REASONS, { error: 'Choisissez un motif' }),
    details: text(1000, 'Précisions').optional(),
    block: z.boolean().optional(),
  }).refine(({ reason, details }) => reason !== OTHER_REASON || details, { path: ['details'], error: 'Précisez ce qui s’est passé' }),
  reportQueue: z.object({ status: z.enum(['pending', 'closed']).default('pending') }),
  decideReport: z.strictObject({ decision: z.enum(DECISIONS, { error: 'Décision inconnue' }) }),
  deleteAccount: z.strictObject({ password: z.string().max(200, 'Mot de passe invalide').optional() }),
  updateFlag: z.strictObject({ enabled: z.boolean({ error: 'Le champ enabled doit être un booléen' }) }),
  objectId: z.object({ id: objectIdString }),
};
