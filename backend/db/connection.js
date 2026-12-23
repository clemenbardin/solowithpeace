const mongoose = require('mongoose');
const logger = require('../lib/logger');
const { mongoConnectionStatus } = require('../metrics');

async function connectDB() {
  const uri = process.env.MONGO_URI;
  await mongoose.connect(uri);
  logger.info('MongoDB connecté');
  mongoConnectionStatus.set(1);
}

module.exports = connectDB;