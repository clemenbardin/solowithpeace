const schemas = require('../schemas');

// Source de la documentation d'API. Un test vérifie que chaque route existante y figure.
// auth : public, cookie, member ou admin.
module.exports = [
  { group: 'Authentification', prefix: '/api/auth', router: require('../routes/auth'), endpoints: [
    ['POST', '/register', 'public', 201, 'Créer un compte', schemas.register, { email: 'lea@example.com', password: 'motdepasse', name: 'Léa Martin', consent: true }],
    ['POST', '/login', 'public', 200, 'Se connecter', schemas.login, { email: 'alice@example.com', password: 'alice123' }],
    ['POST', '/google', 'public', 200, 'Se connecter ou s’inscrire avec Google', schemas.google, { idToken: 'jeton Google', consent: true }],
    ['POST', '/refresh', 'cookie', 200, 'Renouveler le token d’accès (204 sans session)'],
    ['POST', '/logout', 'cookie', 204, 'Fermer la session'],
    ['POST', '/forgot-password', 'public', 202, 'Recevoir un lien de réinitialisation', schemas.forgotPassword, { email: 'lea@example.com' }],
    ['POST', '/reset-password', 'public', 204, 'Choisir un nouveau mot de passe', schemas.resetPassword, { token: 'reçu par email', password: 'nouveau-mdp' }],
    ['POST', '/verify-email', 'member', 204, 'Confirmer son adresse', schemas.verifyEmail, { token: 'reçu par email' }],
    ['POST', '/resend-verification', 'member', 202, 'Renvoyer le lien de confirmation'],
  ] },
  { group: 'Profil', prefix: '/api/users', router: require('../routes/users'), endpoints: [
    ['GET', '/me', 'member', 200, 'Profil courant'],
    ['PATCH', '/me', 'member', 200, 'Modifier son profil', schemas.updateProfile, { interests: ['Gastronomie', 'Street art'], bio: 'Bonjour' }],
    ['DELETE', '/me', 'member', 204, 'Supprimer son compte et ses données', schemas.deleteAccount, { password: 'motdepasse' }],
    ['GET', '/me/export', 'member', 200, 'Exporter ses données'],
  ] },
  { group: 'Voyages', prefix: '/api/trips', router: require('../routes/trips'), endpoints: [
    ['GET', '/', 'member', 200, 'Mes voyages'],
    ['POST', '/', 'member', 201, 'Déclarer un voyage', schemas.trip, { destination: 'Barcelone', startDate: '2027-06-12', endDate: '2027-06-18' }],
    ['GET', '/:id', 'member', 200, 'Détail d’un voyage'],
    ['PUT', '/:id', 'member', 200, 'Modifier un voyage', schemas.trip, { destination: 'Barcelone', startDate: '2027-06-13', endDate: '2027-06-18' }],
    ['DELETE', '/:id', 'member', 204, 'Supprimer un voyage et ses conversations'],
    ['GET', '/:id/matches', 'member', 200, 'Profils compatibles (score ≥ 40)'],
  ] },
  { group: 'Contacts', prefix: '/api/matchings', router: require('../routes/matchings'), endpoints: [
    ['GET', '/', 'member', 200, 'Demandes envoyées et reçues'],
    ['POST', '/', 'member', 201, 'Demander un contact', schemas.createMatching, { tripId: '{{tripId}}', userId: '{{userId}}' }],
    ['PATCH', '/:id', 'member', 200, 'Accepter ou refuser une demande reçue', schemas.answerMatching, { status: 'accepted' }],
    ['GET', '/:id/messages', 'member', 200, 'Messages, 50 par page (?before=identifiant)'],
  ] },
  { group: 'Sécurité', prefix: '/api/blocks', router: require('../routes/blocks'), endpoints: [
    ['POST', '/:userId', 'member', 204, 'Bloquer un membre'],
  ] },
  { group: 'Signalements', prefix: '/api/reports', router: require('../routes/reports'), endpoints: [
    ['POST', '/', 'member', 201, 'Signaler un membre', schemas.createReport, { userId: '{{userId}}', reason: 'Propos ou contenu déplacé', details: 'Ce qui s’est passé', block: false }],
    ['GET', '/mine', 'member', 200, 'Mes signalements'],
    ['GET', '/', 'admin', 200, 'File de modération (?status=pending ou closed)'],
    ['GET', '/:id/messages', 'admin', 200, 'Copie des derniers messages'],
    ['PATCH', '/:id', 'admin', 200, 'Décider d’un signalement', schemas.decideReport, { decision: 'warning' }],
  ] },
  { group: 'Fonctionnalités', prefix: '/api/flags', router: require('../routes/flags'), endpoints: [
    ['GET', '/', 'public', 200, 'État des fonctionnalités'],
    ['PATCH', '/:key', 'admin', 200, 'Activer ou désactiver', schemas.updateFlag, { enabled: true }],
  ] },
].map(({ endpoints, ...group }) => ({
  ...group,
  endpoints: endpoints.map(([method, path, auth, status, summary, schema, example]) => ({ method, path, auth, status, summary, schema, example })),
}));
