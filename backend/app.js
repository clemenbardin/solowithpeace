const express = require('express');
const helmet = require('helmet');
const { register, httpRequestsTotal, httpRequestsDurationMs } = require('./metrics');

const logger = require('./lib/logger');
const { apiLimiter } = require('./middleware/rateLimit');
const { ApiError, notFoundHandler, errorHandler } = require('./lib/errors');
const authRouter = require('./routes/auth');
const tripsRouter = require('./routes/trips');
const matchingsRouter = require('./routes/matchings');
const flagsRouter = require('./routes/flags');
const usersRouter = require('./routes/users');
const blocksRouter = require('./routes/blocks');
const reportsRouter = require('./routes/reports');

const app = express();

// Nombre de proxys de confiance devant l'API (1 sur Render).
app.set('trust proxy', Number(process.env.TRUST_PROXY) || 0);

// Pas de CORS : le navigateur ne parle qu'au proxy Next.js, sur la même origine.
app.use(helmet());

app.use((req, res, next) => {
  const end = httpRequestsDurationMs.startTimer();
  const start = Date.now();
  res.on('finish', () => {
    const route = req.route?.path || req.path;
    // Le modèle de route, jamais l'URL : elle peut contenir des identifiants.
    if (req.path !== '/api/health') {
      logger.info('Requête', { method: req.method, route: `${req.baseUrl}${req.route?.path ?? ' (inconnue)'}`, status: res.statusCode, ms: Date.now() - start });
    }
    httpRequestsTotal.inc({ method: req.method, route, status_code: res.statusCode });
    end({ method: req.method, route, status_code: res.statusCode });
  });
  next();
});

// Protégé par METRICS_TOKEN (CDC §18) ; sans ce secret, fermé en production.
app.get('/metrics', async (req, res) => {
  const { METRICS_TOKEN, NODE_ENV } = process.env;
  if (METRICS_TOKEN ? req.get('authorization') !== `Bearer ${METRICS_TOKEN}` : NODE_ENV === 'production') {
    throw new ApiError(404, 'NOT_FOUND', 'Route non trouvée');
  }
  res.set('Content-Type', register.contentType);
  res.end(await register.metrics());
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

app.use('/api', apiLimiter);
app.use(express.json({ limit: '50kb' }));

app.use('/api/auth', authRouter);
app.use('/api/trips', tripsRouter);
app.use('/api/matchings', matchingsRouter);
app.use('/api/flags', flagsRouter);
app.use('/api/users', usersRouter);
app.use('/api/blocks', blocksRouter);
app.use('/api/reports', reportsRouter);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
