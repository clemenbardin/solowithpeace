const { Server } = require('socket.io');
const User = require('./models/User');
const liveSockets = require('./lib/liveSockets');
const { requireActiveAccount } = require('./services/accounts');
const schemas = require('./schemas');
const mailer = require('./services/mailer');
const { verifyAccessToken } = require('./middleware/auth');
const { findConversation, otherMemberId, sendMessage, markRead, countUnread } = require('./services/messages');
const logger = require('./lib/logger');
const { ApiError } = require('./lib/errors');
const { createThrottle } = require('./lib/throttle');
const { messagesSentTotal } = require('./metrics');

const MAX_SOCKETS_PER_USER = 10;

const { roomOf } = liveSockets;

function attachRealtime(server) {
  const io = new Server(server, {
    serveClient: false,
    maxHttpBufferSize: 10_000,
    connectTimeout: 10_000,
    // Le proxy Next.js ne relaie pas les WebSockets : le navigateur se connecte ici directement, sans cookie.
    cors: { origin: process.env.APP_URL || 'http://localhost:3000' },
  });
  liveSockets.register(io);
  const socketCount = (userId) => io.sockets.adapter.rooms.get(roomOf(userId))?.size ?? 0;

  io.use(async (socket, next) => {
    try {
      const { id, exp } = verifyAccessToken(socket.handshake.auth.token);
      await requireActiveAccount(id);
      if (socketCount(id) >= MAX_SOCKETS_PER_USER) {
        throw new ApiError(429, 'TOO_MANY_CONNECTIONS', 'La messagerie est ouverte dans trop d’onglets');
      }
      socket.data = { userId: id, expiresAt: exp * 1000 };
      next();
    } catch (err) {
      if (!(err instanceof ApiError)) {logger.error('Connexion temps réel refusée', { err });}
      next(Object.assign(new Error('Connexion refusée'), { data: { code: err.code || 'INTERNAL_ERROR' } }));
    }
  });

  const throttles = { message: createThrottle(30), typing: createThrottle(60), read: createThrottle(120) };

  io.on('connection', (socket) => {
    const { userId, expiresAt } = socket.data;
    socket.join(roomOf(userId));
    if (socketCount(userId) > MAX_SOCKETS_PER_USER) { // ouvertures simultanées, passées ensemble au contrôle d'entrée
      socket.disconnect(true);
      return;
    }
    // Comme pour l'API, un token expiré ne donne plus accès : le navigateur se reconnecte avec un nouveau.
    const expiry = setTimeout(() => socket.disconnect(true), expiresAt - Date.now());
    socket.on('disconnect', () => clearTimeout(expiry));

    // Chaque événement répond { ok: true, … } ou { ok: false, code, message }.
    const handle = (event, schema, action) => socket.on(event, async (payload, ack) => {
      const reply = typeof ack === 'function' ? ack : () => {};
      try {
        if (!throttles[event](userId)) {throw new ApiError(429, 'RATE_LIMITED', 'Vous écrivez trop vite. Patientez une minute.');}
        const { success, data, error } = schema.safeParse(payload);
        if (!success) {throw new ApiError(400, 'VALIDATION_ERROR', error.issues[0].message);}
        await requireActiveAccount(userId);
        const matching = await findConversation(data.matchingId, userId);
        reply({ ok: true, ...await action(matching, data, otherMemberId(matching, userId)) });
      } catch (err) {
        const known = err instanceof ApiError;
        if (!known) {logger.error('Erreur temps réel', { event, err });}
        reply({ ok: false, code: known ? err.code : 'INTERNAL_ERROR', message: known ? err.message : 'Erreur serveur' });
      }
    });

    handle('message', schemas.sendMessage, async (matching, data, otherId) => {
      const { message, isNew } = await sendMessage(matching, userId, data);
      if (isNew) {
        messagesSentTotal.inc();
        socket.to([roomOf(userId), roomOf(otherId)]).emit('message', { matchingId: matching.id, message });
        notifyByEmail(matching, otherId).catch((err) => logger.error('Email non envoyé', { err }));
      }
      return { message };
    });

    handle('typing', schemas.conversationEvent, (matching, _data, otherId) => {
      io.to(roomOf(otherId)).emit('typing', { matchingId: matching.id });
    });

    handle('read', schemas.conversationEvent, async (matching, _data, otherId) => {
      const readAt = new Date();
      const { modifiedCount } = await markRead(matching, userId, readAt);
      if (modifiedCount) {io.to(roomOf(otherId)).emit('read', { matchingId: matching.id, readAt });}
    });
  });

  // Un seul email par conversation tant que le destinataire n'est pas revenu lire.
  async function notifyByEmail(matching, otherId) {
    if (socketCount(otherId) || await countUnread(matching, otherId) !== 1) {return;}
    const recipient = await User.findById(otherId).select('email');
    if (recipient) {await mailer.sendNewMessage(recipient);}
  }

  return io;
}

module.exports = { attachRealtime };
