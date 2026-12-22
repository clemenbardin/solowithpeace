const crypto = require('crypto');

const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;
const TAG_BYTES = 16;

// MESSAGE_KEYS : clés de 32 octets en base64, séparées par des virgules. La première chiffre ;
// les suivantes ne servent qu'à relire les anciens messages après une rotation.
function loadKeys(value = '') {
  const keys = value.split(',').map((key) => key.trim()).filter(Boolean).map((key) => Buffer.from(key, 'base64'));
  if (!keys.length || keys.some((key) => key.length !== 32)) {
    throw new Error('MESSAGE_KEYS est requis : une ou plusieurs clés de 32 octets en base64 (voir .env.example)');
  }
  return keys.map((key) => ({ id: crypto.createHash('sha256').update(key).digest('hex').slice(0, 8), key }));
}

function createCipher(value) {
  const keys = loadKeys(value);

  // `context` est authentifié avec le texte : un message copié dans une autre conversation devient illisible.
  function encrypt(text, context) {
    const [{ id, key }] = keys;
    const iv = crypto.randomBytes(IV_BYTES);
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv, { authTagLength: TAG_BYTES }).setAAD(Buffer.from(context));
    const data = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
    return [id, ...[iv, cipher.getAuthTag(), data].map((part) => part.toString('base64url'))].join('.');
  }

  // Null si le message est altéré ou si sa clé a été retirée : un message perdu ne bloque pas la conversation.
  function decrypt(payload, context) {
    try {
      const [id, ...parts] = payload.split('.');
      const [iv, tag, data] = parts.map((part) => Buffer.from(part, 'base64url'));
      const { key } = keys.find((candidate) => candidate.id === id);
      const decipher = crypto.createDecipheriv(ALGORITHM, key, iv, { authTagLength: TAG_BYTES }).setAAD(Buffer.from(context)).setAuthTag(tag);
      return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
    } catch {
      return null;
    }
  }

  return { encrypt, decrypt };
}

module.exports = { createCipher };
