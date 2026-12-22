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
      method: 'POST', body: '{"a":1}', headers: { authorization: 'Bearer abc' },
    }, ['auth', 'login']);
    const [, init] = global.fetch.mock.calls[0];
    expect(init.method).toBe('POST');
    expect(init.body).toBe('{"a":1}');
    expect(init.headers.Authorization).toBe('Bearer abc');
  });
});
