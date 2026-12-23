const Block = require('../models/Block');
const Matching = require('../models/Matching');
const User = require('../models/User');
const { ApiError } = require('../lib/errors');

const pairOf = (a, b) => {
  const [userA, userB] = [String(a), String(b)].sort();
  return { userA, userB };
};

async function assertOtherMember(userId, otherId) {
  if (String(userId) === String(otherId)) {throw new ApiError(400, 'SELF_TARGET', 'Vous ne pouvez pas vous viser vous-même');}
  if (!await User.exists({ _id: otherId })) {throw new ApiError(404, 'USER_NOT_FOUND', 'Utilisateur non trouvé');}
}

// Un contact accepté reste en base, invisible des deux membres : la modération peut en avoir besoin.
async function blockMember(userId, otherId) {
  const pair = pairOf(userId, otherId);
  try {
    await Block.updateOne(pair, { $setOnInsert: { blockedBy: userId } }, { upsert: true });
  } catch (err) {
    if (err.code !== 11000) {throw err;} // les deux se sont bloqués en même temps
  }
  await Matching.deleteMany({
    status: 'pending', $or: [{ requester: userId, recipient: otherId }, { requester: otherId, recipient: userId }],
  });
}

const isBlocked = async (a, b) => Boolean(await Block.exists(pairOf(a, b)));

// Identifiants des membres séparés de celui-ci par un blocage, quel qu'en soit l'auteur.
async function blockedIds(userId) {
  const id = String(userId);
  const blocks = await Block.find({ $or: [{ userA: id }, { userB: id }] }).lean();
  return new Set(blocks.map(({ userA, userB }) => String(userA.equals(id) ? userB : userA)));
}

module.exports = { assertOtherMember, blockMember, isBlocked, blockedIds };
