import { NextRequest, NextResponse } from 'next/server';

const BACKEND_URL = process.env.BACKEND_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

// En-tête posé par l'hébergeur avec l'IP du visiteur (« cf-connecting-ip » sur Render).
// Par défaut on lit la dernière entrée de X-Forwarded-For, ajoutée par le proxy le plus proche.
function clientIp(request: NextRequest) {
  const header = process.env.CLIENT_IP_HEADER || 'x-forwarded-for';
  return request.headers.get(header)?.split(',').at(-1)?.trim();
}

const reject = (status: number, code: string, message: string) => NextResponse.json({ code, message }, { status });

// Un autre site ne doit pas pouvoir agir ici, ni connecter le visiteur à un compte qui n'est pas le sien.
function rejectForgedRequest(request: NextRequest, body: string) {
  const site = request.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin' && site !== 'none') {
    return reject(403, 'CROSS_SITE', 'Requête refusée');
  }
  // Couvre les anciens navigateurs : un formulaire externe ne peut pas envoyer ce type de contenu.
  if (body && !/^application\/json\s*(;|$)/i.test(request.headers.get('content-type') || '')) {
    return reject(415, 'UNSUPPORTED_MEDIA_TYPE', 'Format JSON attendu');
  }
  return null;
}

async function proxy(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const url = `${BACKEND_URL}/api/${path.map(encodeURIComponent).join('/')}${new URL(request.url).search}`;

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const auth = request.headers.get('authorization');
  if (auth) headers['Authorization'] = auth;
  const cookie = request.headers.get('cookie');
  if (cookie) headers['Cookie'] = cookie;
  const ip = clientIp(request);
  if (ip && process.env.PROXY_SECRET) {
    headers['X-Client-IP'] = ip;
    headers['X-Proxy-Secret'] = process.env.PROXY_SECRET;
  }

  const init: RequestInit = { method: request.method, headers };
  if (!['GET', 'HEAD'].includes(request.method)) {
    const body = await request.text();
    const rejection = rejectForgedRequest(request, body);
    if (rejection) return rejection;
    init.body = body;
  }

  const upstream = await fetch(url, init);
  const responseHeaders = new Headers({ 'Content-Type': upstream.headers.get('content-type') || 'application/json' });
  upstream.headers.getSetCookie().forEach((value) => responseHeaders.append('Set-Cookie', value));
  const hasBody = upstream.status !== 204 && upstream.status !== 304;
  return new NextResponse(hasBody ? await upstream.text() : null, { status: upstream.status, headers: responseHeaders });
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const DELETE = proxy;
export const PATCH = proxy;
