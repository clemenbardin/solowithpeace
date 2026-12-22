const nodemailer = require('nodemailer');

const appUrl = () => process.env.APP_URL || 'http://localhost:3000';

async function send({ to, subject, text }) {
  const { SMTP_URL, NODE_ENV } = process.env;
  const from = process.env.MAIL_FROM || 'SoloWithPeace <no-reply@localhost>';
  if (SMTP_URL) {
    await nodemailer.createTransport(SMTP_URL).sendMail({ from, to, subject, text });
  } else if (NODE_ENV === 'development') {
    console.log(`[mail] ${subject}\n${text}`);
  } else {
    // Le texte contient un lien secret : ne jamais l'écrire dans les logs hors développement.
    console.error(`[mail] SMTP_URL absent, email non envoyé : ${subject}`);
  }
}

const sendVerification = (user, token) => send({
  to: user.email,
  subject: 'Confirmez votre adresse email',
  text: `Bienvenue sur SoloWithPeace !\n\nConfirmez votre adresse (lien valable 24 heures) :\n${appUrl()}/verification-email?token=${token}\n\nSi vous n'avez pas créé de compte, ignorez ce message.`,
});

const sendPasswordReset = (user, token) => send({
  to: user.email,
  subject: 'Réinitialisez votre mot de passe',
  text: `Choisissez un nouveau mot de passe (lien valable 1 heure) :\n${appUrl()}/reinitialisation?token=${token}\n\nSi vous n'êtes pas à l'origine de cette demande, ignorez ce message.`,
});

// Ni nom ni texte saisi par l'autre membre : il pourrait s'en servir pour glisser un lien dans l'email.
const sendContactRequest = (user) => send({
  to: user.email,
  subject: 'Nouvelle demande de contact',
  text: `Un voyageur souhaite vous rencontrer. Vous êtes libre d'accepter ou de refuser :\n${appUrl()}/contacts`,
});

const sendContactAccepted = (user) => send({
  to: user.email,
  subject: 'Votre demande de contact est acceptée',
  text: `Bonne nouvelle, votre demande a été acceptée :\n${appUrl()}/contacts`,
});

const sendNewMessage = (user) => send({
  to: user.email,
  subject: 'Vous avez un nouveau message',
  text: `Un de vos contacts vous a écrit. Lisez son message et répondez-lui ici :\n${appUrl()}/contacts`,
});

module.exports = { sendVerification, sendPasswordReset, sendContactRequest, sendContactAccepted, sendNewMessage };
