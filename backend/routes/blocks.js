const express = require('express');
const schemas = require('../schemas');
const validate = require('../middleware/validate');
const { verifyToken } = require('../middleware/auth');
const { assertOtherMember, blockMember } = require('../services/blocks');

const router = express.Router();

router.post('/:userId', verifyToken, validate(schemas.blockTarget, 'params'), async (req, res) => {
  const { userId } = req.valid.params;
  await assertOtherMember(req.user.id, userId);
  await blockMember(req.user.id, userId);
  res.status(204).end();
});

module.exports = router;
