const Matching = require('../models/Matching');
const Message = require('../models/Message');
const { createCipher } = require('../lib/messageCipher');
const { toDay, today, addDays } = require('../lib/dates');
const { ApiError } = require('../lib/errors');
const { PERSON_FIELDS } = require('./matching');
const { isBlocked } = require('./blocks');

const PAGE_SIZE = 50;

const { encrypt, decrypt } = createCipher(process.env.MESSAGE_KEYS);
const contextOf = ({ matching, sender }) => `${matching}:${sender}`;

const presentMessage = (message) => ({
  id: message._id.toString(),
  senderId: message.sender.toString(),
  text: decrypt(message.body, contextOf(message)),
  createdAt: message.createdAt,
  readAt: message.readAt,
});

// Lecture seule une fois le séjour commun terminé. Un jour de marge : la fin de journée dépend du fuseau horaire.
const isArchived = (matching) => toDay(matching.endDate) < addDays(today(), -1);

// Le droit d'accès est relu en base à chaque action : seuls les deux membres d'un contact accepté passent,
// tant qu'aucun n'a bloqué l'autre.
async function findConversation(matchingId, userId) {
  const matching = await Matching.findOne({
    _id: matchingId, status: 'accepted', $or: [{ requester: userId }, { recipient: userId }],
  }).populate('requester recipient', PERSON_FIELDS);
  if (!matching?.requester || !matching.recipient || await isBlocked(matching.requester._id, matching.recipient._id)) {
    throw new ApiError(404, 'CONVERSATION_NOT_FOUND', 'Cette conversation n’existe pas ou plus');
  }
  return matching;
}

const otherMemberId = ({ requester, recipient }, userId) => (requester._id.equals(userId) ? recipient : requester)._id.toString();

async function sendMessage(matching, userId, { text, clientId }) {
  if (isArchived(matching)) {
    throw new ApiError(409, 'CONVERSATION_ARCHIVED', 'Le séjour est terminé : cette conversation est en lecture seule');
  }
  const ids = { matching: matching._id, sender: userId };
  try {
    const message = await Message.create({ ...ids, clientId, body: encrypt(text, contextOf(ids)), endDate: matching.endDate });
    return { message: presentMessage(message), isNew: true };
  } catch (err) {
    if (err.code !== 11000) {throw err;}
    return { message: presentMessage(await Message.findOne({ ...ids, clientId })), isNew: false };
  }
}

// Une page de messages, du plus ancien au plus récent. `before` : identifiant du plus ancien message déjà affiché.
async function listMessages(matching, before) {
  const found = await Message.find({ matching: matching._id, ...(before && { _id: { $lt: before } }) })
    .sort({ _id: -1 }).limit(PAGE_SIZE + 1);
  return { messages: found.slice(0, PAGE_SIZE).reverse().map(presentMessage), hasMore: found.length > PAGE_SIZE };
}

const messagesSentBy = async (sender) => (await Message.find({ sender }).sort({ _id: 1 }))
  .map(presentMessage).map(({ text, createdAt }) => ({ text, createdAt }));

const EVIDENCE_SIZE = 20;

// Pour un signalement : les derniers messages tels qu'en base, sans les déchiffrer.
async function copyEvidence(matching) {
  const last = await Message.find({ matching }).sort({ _id: -1 }).limit(EVIDENCE_SIZE).select('sender body createdAt').lean();
  return last.reverse().map(({ sender, body, createdAt }) => ({ sender, body, createdAt }));
}

const readEvidence = ({ matching, author, evidence }) => evidence.map(({ sender, body, createdAt }) => ({
  from: sender.equals(author) ? 'author' : 'target',
  text: decrypt(body, contextOf({ matching, sender })),
  createdAt,
}));

const unreadFilter = (matching, userId) => ({ matching, sender: { $ne: userId }, readAt: null });

const markRead = (matching, userId, readAt) => Message.updateMany(unreadFilter(matching._id, userId), { readAt });

const countUnread = (matching, userId) => Message.countDocuments(unreadFilter(matching._id, userId));

module.exports = { findConversation, otherMemberId, isArchived, sendMessage, listMessages, markRead, countUnread, copyEvidence, readEvidence, messagesSentBy };
