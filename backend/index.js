require('dotenv').config();
const app = require('./app');
const { attachRealtime } = require('./realtime');
const { startRetention } = require('./services/retention');
const logger = require('./lib/logger');
const connectDB = require('./db/connection');

const PORT = process.env.PORT || 5000;

connectDB()
  .then(() => {
    const server = app.listen(PORT, () => {
      logger.info('Backend démarré', { port: PORT });
    });
    attachRealtime(server);
    startRetention();
  })
  .catch((err) => {
    logger.error('Connexion MongoDB impossible', { err });
    process.exit(1);
  });
