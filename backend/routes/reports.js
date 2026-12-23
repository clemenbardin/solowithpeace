const express = require('express');
const Matching = require('../models/Matching');
const Report = require('../models/Report');
const User = require('../models/User');
const schemas = require('../schemas');
const validate = require('../middleware/validate');
const { verifyToken, verifyAdmin } = require('../middleware/auth');
const { sanction } = require('../services/accounts');
const { assertOtherMember, blockMember } = require('../services/blocks');
const { firstName } = require('../services/profile');
const { copyEvidence, readEvidence } = require('../services/messages');
const mailer = require('../services/mailer');
const { PRIORITY_REASONS } = require('../constants/moderation');
const logger = require('../lib/logger');
const { ApiError } = require('../lib/errors');

const router = express.Router();

const MAX_DAILY_REPORTS = 10;
const PAGE_SIZE = 50;
const DAY_MS = 24 * 60 * 60 * 1000;
const MEMBER_FIELDS = 'name role bio bannedAt suspendedUntil';

const notify = (delivery) => delivery.catch((err) => logger.error('Email non envoyé', { err }));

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
  const report = await Report.create({
    author, target, matching: matchingId, reason, details,
    priority: PRIORITY_REASONS.includes(reason),
    evidence: matchingId ? await copyEvidence(matchingId) : [],
  });
  if (await Report.countDocuments({ author, createdAt: { $gt: new Date(Date.now() - DAY_MS) } }) > MAX_DAILY_REPORTS) {
    await report.deleteOne();
    throw new ApiError(429, 'TOO_MANY_REPORTS', 'Vous avez envoyé beaucoup de signalements aujourd’hui. Réessayez demain.');
  }
  res.status(201).json({ id: report._id, status: report.status });
});

// Suivi par l'auteur : il sait que c'est examiné, sans connaître la décision.
router.get('/mine', verifyToken, async (req, res) => {
  const reports = await Report.find({ author: req.user.id }).sort({ createdAt: -1 }).limit(PAGE_SIZE).populate('target', 'name');
  res.json(reports.map(({ _id, reason, details, status, createdAt, target }) => ({
    id: _id, reason, details: details || '', createdAt, examined: status !== 'pending', firstName: target ? firstName(target) : null,
  })));
});

const presentMember = (user) => user && {
  id: user._id,
  name: user.name,
  role: user.role,
  bio: user.bio || '',
  banned: Boolean(user.bannedAt),
  suspendedUntil: user.suspendedUntil > new Date() ? user.suspendedUntil : null,
};

const present = (report, history) => ({
  id: report._id,
  reason: report.reason,
  priority: report.priority,
  details: report.details || '',
  status: report.status,
  decision: report.decision || null,
  createdAt: report.createdAt,
  decidedAt: report.decidedAt || null,
  author: presentMember(report.author) || null,
  target: presentMember(report.target) || null,
  messageCount: report.evidence.length,
  history,
});

// Antécédents des personnes signalées : aide à juger une récidive.
async function historyOf(targets) {
  const rows = await Report.aggregate([
    { $match: { target: { $in: targets } } },
    { $group: { _id: '$target', reports: { $sum: 1 }, sanctions: { $sum: { $cond: [{ $in: ['$decision', ['warning', 'suspension', 'ban']] }, 1, 0] } } } },
  ]);
  return new Map(rows.map(({ _id, reports, sanctions }) => [String(_id), { reports, sanctions }]));
}

router.get('/', verifyAdmin, validate(schemas.reportQueue, 'query'), async (req, res) => {
  const closed = req.valid.query.status === 'closed';
  const filter = { status: closed ? { $ne: 'pending' } : 'pending', anonymizedAt: null };
  const [reports, total] = await Promise.all([
    Report.find(filter).sort(closed ? { decidedAt: -1 } : { priority: -1, createdAt: 1 }).limit(PAGE_SIZE).populate('author target', MEMBER_FIELDS),
    Report.countDocuments(filter),
  ]);
  const history = await historyOf(reports.map(({ target }) => target?._id).filter(Boolean));
  res.json({ total, reports: reports.map((report) => present(report, history.get(String(report.target?._id)) || { reports: 0, sanctions: 0 })) });
});

// Les messages ne sont déchiffrés que sur demande, signalement par signalement.
router.get('/:id/messages', verifyAdmin, validate(schemas.objectId, 'params'), async (req, res) => {
  const report = await Report.findById(req.valid.params.id);
  if (!report) {throw new ApiError(404, 'REPORT_NOT_FOUND', 'Signalement non trouvé');}
  logger.info('Messages d’un signalement lus', { admin: req.user.id, report: report.id });
  res.json(readEvidence(report));
});

router.patch('/:id', verifyAdmin, validate(schemas.objectId, 'params'), validate(schemas.decideReport), async (req, res) => {
  const { decision } = req.valid.body;
  const current = await Report.findById(req.valid.params.id);
  if (!current) {throw new ApiError(404, 'REPORT_NOT_FOUND', 'Signalement non trouvé');}
  const target = await User.findById(current.target).select('email role');
  if (target?.role === 'Admin' && decision !== 'dismissed') {
    throw new ApiError(409, 'TARGET_IS_ADMIN', 'Un administrateur ne peut pas être sanctionné ici');
  }

  // Une seule décision par signalement, même si deux administrateurs répondent en même temps.
  const report = await Report.findOneAndUpdate(
    { _id: current._id, status: 'pending' },
    { $set: { status: decision === 'dismissed' ? 'dismissed' : 'resolved', decision, decidedBy: req.user.id, decidedAt: new Date() } },
    { returnDocument: 'after' }
  );
  if (!report) {throw new ApiError(409, 'ALREADY_DECIDED', 'Ce signalement a déjà été traité');}
  try {
    if (target) {await sanction(target._id, decision);}
  } catch (err) {
    await Report.updateOne({ _id: report._id }, { $set: { status: 'pending' }, $unset: { decision: 1, decidedBy: 1, decidedAt: 1 } });
    throw err;
  }

  if (target && decision !== 'dismissed') {notify(mailer.sendSanction(target, decision));}
  const author = await User.findById(report.author).select('email');
  if (author) {notify(mailer.sendReportHandled(author));}
  res.json({ id: report._id, status: report.status, decision });
});

module.exports = router;
