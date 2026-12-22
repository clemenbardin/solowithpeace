const { z } = require('zod');
const { SELECTABLE_ROLES, INTERESTS, TIME_SLOTS, ACTIVITY_TYPES, GROUP_SIZES } = require('./constants/profile');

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

module.exports = {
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
    consent: consent.optional(),
    completeOnboarding: z.literal(true).optional(),
  }),
  objectId: z.object({ id: z.string().regex(/^[a-f\d]{24}$/i, 'Identifiant invalide') }),
};
