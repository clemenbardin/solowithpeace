const fs = require('fs');
const path = require('path');
const { redact } = require('../lib/logger');
const groups = require('../scripts/endpoints');
const { files } = require('../scripts/buildApiDocs');

describe('documentation d’API', () => {
  it.each(groups.map(({ prefix, router, endpoints }) => [prefix, router, endpoints]))('décrit toutes les routes de %s', (_prefix, router, endpoints) => {
    const actual = router.stack.filter(({ route }) => route).flatMap(({ route }) => Object.keys(route.methods).map((method) => `${method.toUpperCase()} ${route.path}`));
    expect(endpoints.map(({ method, path: route }) => `${method} ${route}`).sort()).toEqual(actual.sort());
  });

  it('donne des exemples acceptés par la validation', () => {
    const examples = groups.flatMap(({ endpoints }) => endpoints).filter(({ schema }) => schema);
    examples.forEach(({ schema, example, summary }) => {
      const filled = JSON.parse(JSON.stringify(example).replace(/{{\w+}}/g, 'a'.repeat(24)));
      if (filled.startDate) {Object.assign(filled, { startDate: new Date().toISOString().slice(0, 10), endDate: new Date().toISOString().slice(0, 10) });}
      expect([summary, schema.safeParse(filled).success]).toEqual([summary, true]);
    });
  });

  it('est à jour (sinon : npm run docs:api)', () => {
    Object.entries(files()).forEach(([name, content]) => {
      expect(fs.readFileSync(path.join(__dirname, '../../docs/api', name), 'utf8').replace(/\r\n/g, '\n')).toBe(content);
    });
  });
});

it('le journal masque les secrets et réduit les erreurs', () => {
  const err = Object.assign(new Error('panne'), { keyValue: { email: 'lea@test.com' } });
  const line = redact().transform({ level: 'info', message: 'x', password: 'a', accessToken: 'b', email: 'c', port: 5000, err });
  expect(line).toMatchObject({ password: '[masqué]', accessToken: '[masqué]', email: '[masqué]', port: 5000, err: { message: 'panne' } });
  expect(JSON.stringify(line)).not.toContain('lea@test.com');
});

it.each([
  ['550 rejeté : <lea@test.com>', 'lea@test.com'],
  ['Wrong segments: eyJhbGciOi.eyJlbWFpbCI6.c2lnbmF0dXJl', 'eyJlbWFpbCI6'],
  ['connexion à mongodb+srv://admin:motdepasse@cluster.net', 'motdepasse'],
  ['GET /reinitialisation?token=abc123', 'abc123'],
])('le journal masque aussi les secrets dans les messages : %s', (text, secret) => {
  const line = redact().transform({ level: 'error', message: text, err: new Error(text) });
  expect(JSON.stringify(line)).not.toContain(secret);
  expect(line.message).toContain('[masqué]');
});
