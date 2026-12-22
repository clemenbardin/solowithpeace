const assertSeedAllowed = require('../db/assertSeedAllowed');

const LOCAL = 'mongodb://mongo:27017/solowithpeace';
const ATLAS = 'mongodb+srv://u:p@cluster.example.net/db';

describe('assertSeedAllowed', () => {
  it.each([LOCAL, 'mongodb://127.0.0.1:27017/', 'mongodb://u:p@localhost/db'])('accepte la base locale %s', (MONGO_URI) => {
    expect(() => assertSeedAllowed({ NODE_ENV: 'development', MONGO_URI })).not.toThrow();
  });

  it.each([undefined, '', 'production', 'staging'])('refuse NODE_ENV=%s, même avec --allow-remote', (NODE_ENV) => {
    expect(() => assertSeedAllowed({ NODE_ENV, MONGO_URI: LOCAL }, ['--allow-remote'])).toThrow(/NODE_ENV/);
  });

  it.each([ATLAS, undefined, 'mongodb://localhost,evil.example/db', 'mongodb://localhost@evil.example/db'])('refuse la base non locale %s', (MONGO_URI) => {
    expect(() => assertSeedAllowed({ NODE_ENV: 'development', MONGO_URI })).toThrow(/base locale/);
  });

  it('accepte une base distante avec --allow-remote', () => {
    expect(() => assertSeedAllowed({ NODE_ENV: 'development', MONGO_URI: ATLAS }, ['--allow-remote'])).not.toThrow();
  });
});
