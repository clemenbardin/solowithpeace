const LOCAL_HOSTS = ['localhost', '127.0.0.1', 'mongo'];

// Le seed crée des comptes aux mots de passe connus : refus par défaut hors base locale.
function assertSeedAllowed({ NODE_ENV, MONGO_URI = '' }, args = []) {
  if (!['development', 'test'].includes(NODE_ENV)) {
    throw new Error('Seed refusé : NODE_ENV doit valoir explicitement « development » ou « test »');
  }
  const authority = MONGO_URI.match(/^mongodb:\/\/([^/?]+)/)?.[1] || '';
  const hosts = authority.slice(authority.lastIndexOf('@') + 1).split(',').map((h) => h.replace(/:\d+$/, ''));
  const isLocal = hosts.every((host) => LOCAL_HOSTS.includes(host));
  if (!isLocal && !args.includes('--allow-remote')) {
    throw new Error('Seed refusé : MONGO_URI ne vise pas une base locale (--allow-remote pour forcer sur une base de test distante)');
  }
}

module.exports = assertSeedAllowed;
