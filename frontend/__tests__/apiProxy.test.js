/** @jest-environment node */
import { NextRequest } from 'next/server';
import { GET, POST } from '../app/api/[...path]/route';

const call = (handler, url, init, path) =>
  handler(new NextRequest(url, init), { params: Promise.resolve({ path }) });

describe('proxy /api', () => {
  beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValue(
      new Response('{"ok":true}', { status: 201, headers: { 'content-type': 'application/json' } })
    );
  });

  it('transmet le chemin, la query et le statut', async () => {
    const res = await call(GET, 'http://front/api/trips?limit=3', {}, ['trips']);
    const [url, init] = global.fetch.mock.calls[0];
    expect(url).toMatch(/\/api\/trips\?limit=3$/);
    expect(init.body).toBeUndefined();
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ ok: true });
  });

  it('transmet le corps et l’en-tête Authorization', async () => {
    await call(POST, 'http://front/api/auth/login', {
      method: 'POST', body: '{"a":1}', headers: { authorization: 'Bearer abc', 'content-type': 'application/json' },
    }, ['auth', 'login']);
    const [, init] = global.fetch.mock.calls[0];
    expect(init.method).toBe('POST');
    expect(init.body).toBe('{"a":1}');
    expect(init.headers.Authorization).toBe('Bearer abc');
  });

  it('fait suivre les cookies dans les deux sens et une réponse 204', async () => {
    const headers = new Headers();
    headers.append('set-cookie', 'a=1; HttpOnly');
    headers.append('set-cookie', 'b=2');
    global.fetch.mockResolvedValue(new Response(null, { status: 204, headers }));
    const res = await call(POST, 'http://front/api/auth/logout', { method: 'POST', headers: { cookie: 'swp_refresh=x' } }, ['auth', 'logout']);
    expect(global.fetch.mock.calls[0][1].headers.Cookie).toBe('swp_refresh=x');
    expect(res.status).toBe(204);
    expect(res.headers.getSetCookie()).toEqual(['a=1; HttpOnly', 'b=2']);
  });

  describe('requêtes forgées par un autre site', () => {
    const login = (headers) => call(POST, 'http://front/api/auth/login', { method: 'POST', body: '{"a":1}', headers }, ['auth', 'login']);

    it.each([
      [{ 'sec-fetch-site': 'cross-site', 'content-type': 'application/json' }, 403],
      [{ 'sec-fetch-site': 'same-site', 'content-type': 'application/json' }, 403],
      [{ 'content-type': 'text/plain' }, 415],
      [{ 'content-type': 'application/x-www-form-urlencoded' }, 415],
      [{ 'content-type': 'text/plain; application/json' }, 415],
    ])('refuse %j', async (headers, status) => {
      expect((await login(headers)).status).toBe(status);
      expect(global.fetch).not.toHaveBeenCalled();
    });

    it('accepte le site lui-même', async () => {
      expect((await login({ 'sec-fetch-site': 'same-origin', 'content-type': 'application/json; charset=utf-8' })).status).toBe(201);
    });
  });

  describe('IP du visiteur', () => {
    const previous = { ...process.env };
    afterEach(() => { process.env = { ...previous }; });
    const sentHeaders = async (headers) => {
      await call(GET, 'http://front/api/trips', { headers }, ['trips']);
      return global.fetch.mock.calls[0][1].headers;
    };

    it('n’est transmise qu’avec le secret partagé, sans croire celle annoncée par le visiteur', async () => {
      process.env.PROXY_SECRET = 's';
      expect(await sentHeaders({ 'x-forwarded-for': 'usurpée, 1.2.3.4', 'x-client-ip': 'usurpée' }))
        .toMatchObject({ 'X-Client-IP': '1.2.3.4', 'X-Proxy-Secret': 's' });
    });

    it('n’est pas transmise sans secret', async () => {
      delete process.env.PROXY_SECRET;
      expect((await sentHeaders({ 'x-forwarded-for': '1.2.3.4' }))['X-Client-IP']).toBeUndefined();
    });

    it('peut venir de l’en-tête de l’hébergeur', async () => {
      Object.assign(process.env, { PROXY_SECRET: 's', CLIENT_IP_HEADER: 'cf-connecting-ip' });
      expect((await sentHeaders({ 'cf-connecting-ip': '5.6.7.8' }))['X-Client-IP']).toBe('5.6.7.8');
    });
  });
});
