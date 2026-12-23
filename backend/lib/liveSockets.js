// Permet à l'API HTTP de couper la messagerie d'un membre sanctionné ou supprimé.
let io = null;

const roomOf = (userId) => `user:${userId}`;

module.exports = {
  roomOf,
  register: (server) => { io = server; },
  disconnect: (userId) => io?.in(roomOf(userId)).disconnectSockets(true),
};
