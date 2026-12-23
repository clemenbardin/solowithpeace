const jwt = require('jsonwebtoken');
const { requireActiveAccount } = require('../services/accounts');
const { ApiError } = require('../lib/errors');

const { JWT_SECRET } = process.env;

if (!JWT_SECRET) {
  throw new Error('JWT_SECRET est requis : définissez-le dans l’environnement (voir .env.example)');
}

const ACCESS_TOKEN_TTL = '15m';

const signAccessToken = (user) =>
  jwt.sign({ id: user._id.toString(), role: user.role }, JWT_SECRET, { algorithm: 'HS256', expiresIn: ACCESS_TOKEN_TTL });

function verifyAccessToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    throw new ApiError(401, 'TOKEN_INVALID', 'Token invalide ou expiré');
  }
}

const verifyToken = async (req, res, next) => {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) {
    throw new ApiError(401, 'TOKEN_MISSING', 'Token manquant');
  }
  const { id } = verifyAccessToken(token);
  const { role } = await requireActiveAccount(id);
  req.user = { id, role };
  next();
};

const verifyAdmin = [
  verifyToken,
  (req, res, next) => {
    if (req.user.role !== 'Admin') {
      throw new ApiError(403, 'FORBIDDEN', 'Accès administrateur requis');
    }
    next();
  },
];

module.exports = { signAccessToken, verifyAccessToken, verifyToken, verifyAdmin };
