const os = require('os');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const FeatureFlag = require('./models/FeatureFlag');

jest.setTimeout(600000);

let mongoServer;

async function seedTestData() {
  const passwordHash = await bcrypt.hash('admin', 10);

  await User.create({
    email: 'admin@admin.com',
    password: passwordHash,
    name: 'Admin SoloWithPeace',
    role: 'Admin',
    avatar_initials: 'AS',
    bio: 'Organisateur de voyages test.',
    country: 'France',
    languages: ['Français', 'Anglais'],
    interests: ['Culture', 'Randonnée'],
  });

  await User.create({
    email: 'user@user.com',
    password: await bcrypt.hash('user123', 10),
    name: 'Utilisateur Test',
    role: 'Voyageur',
    avatar_initials: 'UT',
    bio: 'Voyageur test prêt à rejoindre un groupe.',
    country: 'Belgique',
    languages: ['Français'],
    interests: ['Rencontres', 'Gastronomie'],
  });

  await FeatureFlag.create([
    {
      key: 'maintenance_mode',
      name: 'Maintenance Mode',
      description: 'Enable maintenance mode to restrict access',
      enabled: false,
    },  ]);
}

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create({ instance: { launchTimeout: 60000 } });
  process.env.MONGO_URI = mongoServer.getUri();
  process.env.NODE_ENV = 'test';
  // Le pilote MongoDB charge « os » via import() dynamique, indisponible dans le bac à sable Jest.
  await mongoose.connect(process.env.MONGO_URI, { runtimeAdapters: { os } });
  await seedTestData();
});

beforeEach(async () => {
  const collections = mongoose.connection.collections;
  for (const key in collections) {
    await collections[key].deleteMany({});
  }
  await seedTestData();
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});
