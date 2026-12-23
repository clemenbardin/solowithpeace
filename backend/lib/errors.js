const logger = require('./logger');

// Structure d'erreur unifiée du CDC §6.2.2 : { code, message, details }
class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const body = ({ code, message, details }) => ({ code, message, ...(details && { details }) });

function notFoundHandler(req, res) {
  res.status(404).json(body({ code: 'NOT_FOUND', message: 'Route non trouvée' }));
}

// Express reconnaît un gestionnaire d'erreurs à ses quatre paramètres.
function errorHandler(err, req, res, _next) {
  if (err instanceof ApiError) {
    return res.status(err.status).json(body(err));
  }
  // Erreurs du parseur JSON : corps illisible ou trop volumineux.
  if (err.type && err.status >= 400 && err.status < 500) {
    return res.status(err.status).json(body({ code: 'INVALID_BODY', message: 'Corps de requête invalide' }));
  }
  logger.error('Erreur interne', { method: req.method, path: req.path, err });
  return res.status(500).json(body({ code: 'INTERNAL_ERROR', message: 'Erreur serveur' }));
}

module.exports = { ApiError, notFoundHandler, errorHandler };
