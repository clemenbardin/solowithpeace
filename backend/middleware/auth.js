const jwt = require('jsonwebtoken');
const { ApiError } = require('../lib/errors');

const { JWT_SECRET } = process.env;

if (!JWT_SECRET) {
  throw new Error('JWT_SECRET est requis : définissez-le dans l’environnement (voir .env.example)');
}

const ACCESS_TOKEN_TTL = '15m';

const signAccessToken = (user) =>
  jwt.sign({ id: user._id.toString(), role: user.role }, JWT_SECRET, { algorithm: 'HS256', expiresIn: ACCESS_TOKEN_TTL });

const verifyToken = (req, res, next) => {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) {
    throw new ApiError(401, 'TOKEN_MISSING', 'Token manquant');
  }
  try {
    req.user = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    throw new ApiError(401, 'TOKEN_INVALID', 'Token invalide ou expiré');
  }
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

module.exports = { signAccessToken, verifyToken, verifyAdmin };
