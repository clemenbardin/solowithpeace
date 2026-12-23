require('dotenv').config();
const app = require('./app');
const { attachRealtime } = require('./realtime');
const { startRetention } = require('./services/retention');
const connectDB = require('./db/connection');

const PORT = process.env.PORT || 5000;

connectDB()
  .then(() => {
    const server = app.listen(PORT, () => {
      console.log(`[SoloWithPeace] Backend démarré sur http://localhost:${PORT}`);
    });
    attachRealtime(server);
    startRetention();
  })
  .catch((err) => {
    console.error('[SoloWithPeace] Erreur de connexion MongoDB:', err);
    process.exit(1);
  });
