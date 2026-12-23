const express = require('express');
const Matching = require('../models/Matching');
const Report = require('../models/Report');
const schemas = require('../schemas');
const validate = require('../middleware/validate');
const { verifyToken } = require('../middleware/auth');
const { assertOtherMember, blockMember } = require('../services/blocks');
const { ApiError } = require('../lib/errors');

const router = express.Router();

const MAX_DAILY_REPORTS = 10;
const DAY_MS = 24 * 60 * 60 * 1000;

// Un blocage n'empêche pas de signaler : sinon, bloquer sa victime suffirait à lui échapper.
router.post('/', verifyToken, validate(schemas.createReport), async (req, res) => {
  const { userId: target, matchingId, reason, details, block } = req.valid.body;
  const author = req.user.id;
  await assertOtherMember(author, target);
  if (matchingId && !await Matching.exists({
    _id: matchingId, $or: [{ requester: author, recipient: target }, { requester: target, recipient: author }],
  })) {
    throw new ApiError(404, 'MATCHING_NOT_FOUND', 'Ce contact n’existe pas ou plus');
  }
  // Avant la limite quotidienne : se protéger doit toujours être possible.
  if (block) {await blockMember(author, target);}

  // Enregistré avant de compter : des envois simultanés ne peuvent pas dépasser la limite.
  const report = await Report.create({ author, target, matching: matchingId, reason, details });
  if (await Report.countDocuments({ author, createdAt: { $gt: new Date(Date.now() - DAY_MS) } }) > MAX_DAILY_REPORTS) {
    await report.deleteOne();
    throw new ApiError(429, 'TOO_MANY_REPORTS', 'Vous avez envoyé beaucoup de signalements aujourd’hui. Réessayez demain.');
  }
  res.status(201).json({ id: report._id, status: report.status });
});

module.exports = router;
