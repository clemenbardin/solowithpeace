// Génère docs/api/openapi.json et docs/api/postman_collection.json : npm run docs:api
process.env.NODE_ENV = 'test'; // aucun secret requis : rien n'est exécuté, seules les définitions sont lues
process.env.JWT_SECRET ||= 'documentation';
process.env.MESSAGE_KEYS ||= Buffer.alloc(32).toString('base64');

const fs = require('fs');
const path = require('path');
const { z } = require('zod');
const groups = require('./endpoints');

const AUTH_LABEL = { public: 'Public', cookie: 'Cookie de session', member: 'Membre connecté', admin: 'Administrateur' };
const isProtected = (auth) => auth === 'member' || auth === 'admin';
const fullPath = (prefix, route) => `${prefix}${route === '/' ? '' : route}`;

function buildOpenApi() {
  const paths = {};
  groups.forEach(({ group, prefix, endpoints }) => endpoints.forEach(({ method, path: route, auth, status, summary, schema, example }) => {
    const url = fullPath(prefix, route).replace(/:(\w+)/g, '{$1}');
    const parameters = [...url.matchAll(/{(\w+)}/g)].map(([, name]) => ({ name, in: 'path', required: true, schema: { type: 'string' } }));
    (paths[url] ??= {})[method.toLowerCase()] = {
      tags: [group],
      summary,
      description: `Accès : ${AUTH_LABEL[auth]}.`,
      ...(parameters.length && { parameters }),
      ...(isProtected(auth) && { security: [{ bearer: [] }] }),
      ...(auth === 'cookie' && { security: [{ session: [] }] }),
      ...(schema && { requestBody: { required: true, content: { 'application/json': {
        schema: { ...z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' }), $schema: undefined }, example,
      } } } }),
      responses: { [status]: { description: 'Succès' }, default: { $ref: '#/components/responses/Error' } },
    };
  }));
  return {
    openapi: '3.1.0',
    info: { title: 'API SoloWithPeace', version: '1.0.0', description: 'Limites : 100 requêtes par minute et par visiteur, 10 sur les routes sensibles.' },
    servers: [{ url: 'http://localhost:5000' }],
    paths,
    components: {
      securitySchemes: { bearer: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, session: { type: 'apiKey', in: 'cookie', name: 'swp_refresh' } },
      responses: { Error: { description: 'Erreur', content: { 'application/json': { schema: {
        type: 'object', required: ['code', 'message'],
        properties: { code: { type: 'string' }, message: { type: 'string' }, details: { type: 'array', items: {} } },
      } } } } },
    },
  };
}

// La connexion enregistre le token : les requêtes suivantes l'utilisent sans copier-coller.
const SAVE_TOKEN = ['const { token } = pm.response.json();', "if (token) pm.collectionVariables.set('token', token);"];

function buildPostman() {
  const variable = Object.entries({ baseUrl: 'http://localhost:5000', token: '', id: '', userId: '', tripId: '', key: 'maintenance_mode' }).map(([key, value]) => ({ key, value }));
  const item = groups.map(({ group, prefix, endpoints }) => ({
    name: group,
    item: endpoints.map(({ method, path: route, auth, summary, example }) => ({
      name: summary,
      ...(['/login', '/register', '/refresh'].includes(route) && { event: [{ listen: 'test', script: { type: 'text/javascript', exec: SAVE_TOKEN } }] }),
      request: {
        method,
        description: `Accès : ${AUTH_LABEL[auth]}.`,
        ...(!isProtected(auth) && { auth: { type: 'noauth' } }),
        header: example ? [{ key: 'Content-Type', value: 'application/json' }] : [],
        url: `{{baseUrl}}${fullPath(prefix, route).replace(/:(\w+)/g, '{{$1}}')}`,
        ...(example && { body: { mode: 'raw', raw: JSON.stringify(example, null, 2) } }),
      },
    })),
  }));
  return {
    info: { name: 'SoloWithPeace', schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json', description: 'Lancez « Se connecter » en premier : le token est enregistré pour les autres requêtes.' },
    auth: { type: 'bearer', bearer: [{ key: 'token', value: '{{token}}', type: 'string' }] },
    variable,
    item,
  };
}

const render = (document) => `${JSON.stringify(document, null, 2)}\n`;
const files = () => ({ 'openapi.json': render(buildOpenApi()), 'postman_collection.json': render(buildPostman()) });

if (require.main === module) {
  const directory = path.join(__dirname, '../../docs/api');
  fs.mkdirSync(directory, { recursive: true });
  Object.entries(files()).forEach(([name, content]) => fs.writeFileSync(path.join(directory, name), content));
  console.log('[Docs] docs/api mis à jour');
  process.exit(0);
}

module.exports = { files };
