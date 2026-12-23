const Block = require('../models/Block');
const ContactAttempt = require('../models/ContactAttempt');
const EmailToken = require('../models/EmailToken');
const Matching = require('../models/Matching');
const Message = require('../models/Message');
const RefreshToken = require('../models/RefreshToken');
const Report = require('../models/Report');
const Trip = require('../models/Trip');
const TripQuota = require('../models/TripQuota');
const User = require('../models/User');
const liveSockets = require('../lib/liveSockets');
const { ApiError } = require('../lib/errors');

const SUSPENSION_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

const formatDay = (date) => date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' });

function assertActive({ bannedAt, suspendedUntil }) {
  if (bannedAt) {throw new ApiError(403, 'ACCOUNT_BANNED', 'Votre compte a été fermé par la modération.');}
  if (suspendedUntil > new Date()) {
    throw new ApiError(403, 'ACCOUNT_SUSPENDED', `Votre compte est suspendu jusqu’au ${formatDay(suspendedUntil)}.`);
  }
}

// Relu en base à chaque requête : une sanction ou une suppression n'attend pas l'expiration du token (15 min).
async function requireActiveAccount(userId) {
  const account = await User.findById(userId).select('role bannedAt suspendedUntil').lean();
  if (!account) {throw new ApiError(401, 'TOKEN_INVALID', 'Compte introuvable');}
  assertActive(account);
  return account;
}

async function closeSessions(userId) {
  await RefreshToken.deleteMany({ user: userId });
  liveSockets.disconnect(userId);
}

async function sanction(userId, decision) {
  if (decision === 'suspension') {
    await User.updateOne({ _id: userId }, { $max: { suspendedUntil: new Date(Date.now() + SUSPENSION_DAYS * DAY_MS) } });
    await closeSessions(userId);
  }
  if (decision === 'ban') {
    await User.updateOne({ _id: userId }, { $set: { bannedAt: new Date() } });
    await Matching.deleteMany({ status: 'pending', $or: [{ requester: userId }, { recipient: userId }] });
    await closeSessions(userId);
  }
}

async function eraseTraces(userId) {
  const contacts = { $or: [{ requester: userId }, { recipient: userId }] };
  const matchings = await Matching.distinct('_id', contacts);
  await Matching.deleteMany(contacts); // d'abord l'accès, puis les messages
  await Message.deleteMany({ $or: [{ matching: { $in: matchings } }, { sender: userId }] });
  await Promise.all([
    Trip.deleteMany({ owner: userId }),
    TripQuota.deleteMany({ owner: userId }),
    ContactAttempt.deleteMany(contacts),
    Block.deleteMany({ $or: [{ userA: userId }, { userB: userId }] }),
    EmailToken.deleteMany({ user: userId }),
    RefreshToken.deleteMany({ user: userId }),
  ]);
  // Les signalements ne gardent que le motif et la décision, plus ce qui concerne l'autre personne.
  await Report.updateMany({ target: userId, status: 'pending' }, { $set: { status: 'dismissed', decidedAt: new Date() } });
  await Report.updateMany({ 'evidence.sender': userId }, { $pull: { evidence: { sender: userId } } });
  await Report.updateMany({ author: userId }, { $unset: { author: 1, details: 1 } });
  await Report.updateMany({ target: userId }, { $unset: { target: 1, details: 1 } });
}

// Le compte part après ses données, pour pouvoir recommencer en cas de panne. Le second passage
// retire ce qu'une requête simultanée aurait créé entre-temps.
async function eraseAccount(userId) {
  await eraseTraces(userId);
  await User.deleteOne({ _id: userId });
  liveSockets.disconnect(userId);
  await eraseTraces(userId);
}

module.exports = { SUSPENSION_DAYS, assertActive, requireActiveAccount, sanction, eraseAccount };
