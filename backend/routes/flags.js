const express = require('express');
const FeatureFlag = require('../models/FeatureFlag');
const schemas = require('../schemas');
const validate = require('../middleware/validate');
const { verifyAdmin } = require('../middleware/auth');
const { ApiError } = require('../lib/errors');

const router = express.Router();

router.get('/', async (req, res) => {
  const flags = await FeatureFlag.find().sort({ key: 1 });
  res.json(flags.map(({ key, name, description, enabled }) => ({ key, name, description, enabled })));
});

router.patch('/:key', verifyAdmin, validate(schemas.updateFlag), async (req, res) => {
  const { enabled } = req.valid.body;
  const flag = await FeatureFlag.findOneAndUpdate({ key: String(req.params.key) }, { enabled }, { returnDocument: 'after' });
  if (!flag) {throw new ApiError(404, 'FLAG_NOT_FOUND', 'Fonctionnalité introuvable');}
  res.json({ key: flag.key, enabled: flag.enabled });
});

module.exports = router;
