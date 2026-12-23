const winston = require('winston');
require('winston-daily-rotate-file');

const { NODE_ENV, LOG_LEVEL, LOG_DIR } = process.env;
const SECRET_KEYS = /pass|token|secret|authorization|cookie|email/i;

// Les bibliothèques recopient parfois un token ou une adresse dans leurs messages d'erreur.
const scrub = (text) => text
  .replace(/[^\s@<>"']+@[^\s@<>"']+/g, '[masqué]') // email, ou identifiants dans une URL
  .replace(/[\w-]{8,}\.[\w-]{8,}\.[\w-]*/g, '[masqué]') // JWT
  .replace(/(token|password|secret)=[^\s&"']+/gi, '$1=[masqué]');

// Aucun mot de passe, token ni email dans les logs (CDC §8.4), même passé par erreur.
const redact = winston.format((info) => {
  if (info.err instanceof Error) {
    const { name, message, code, stack } = info.err;
    info.err = { name, message: scrub(message), code, stack: scrub(stack ?? '') };
  }
  Object.entries(info).forEach(([key, value]) => {
    if (SECRET_KEYS.test(key)) {info[key] = '[masqué]';}
    else if (typeof value === 'string') {info[key] = scrub(value);}
  });
  return info;
});

const readable = winston.format.printf(({ timestamp, level, message, err, ...rest }) => {
  const extra = Object.keys(rest).length ? ` ${JSON.stringify(rest)}` : '';
  return `${timestamp} ${level} ${message}${extra}${err ? `\n${err.stack}` : ''}`;
});

const isDevelopment = NODE_ENV === 'development';
const json = winston.format.combine(redact(), winston.format.timestamp(), winston.format.json());

const logger = winston.createLogger({
  level: LOG_LEVEL || 'info',
  silent: NODE_ENV === 'test',
  transports: [new winston.transports.Console({
    format: isDevelopment ? winston.format.combine(redact(), winston.format.timestamp({ format: 'HH:mm:ss' }), readable) : json,
  })],
});

// L'hébergeur garde la sortie standard ; LOG_DIR ajoute des fichiers quotidiens, conservés 30 jours.
if (LOG_DIR) {
  logger.add(new winston.transports.DailyRotateFile({ dirname: LOG_DIR, filename: 'swp-%DATE%.log', maxFiles: '30d', format: json }));
}

module.exports = logger;
module.exports.redact = redact;
