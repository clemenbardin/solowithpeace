import type { AuthUser } from '../context/AuthContext';

export type Session = { token: string; user: AuthUser };

// Gardé en mémoire seulement : un script injecté ne peut pas le relire depuis le stockage du navigateur.
let accessToken: string | null = null;
let pendingRefresh: Promise<Session | null> | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export const getAccessToken = () => accessToken;

async function requestRefresh(): Promise<Session | null> {
  try {
    const res = await fetch('/api/auth/refresh', { method: 'POST' });
    if (res.status !== 200) return null;
    const session: Session = await res.json();
    accessToken = session.token;
    return session;
  } catch {
    return null;
  }
}

// Les appels simultanés partagent le même renouvellement : le token de session ne sert qu'une fois.
export function refreshSession(): Promise<Session | null> {
  pendingRefresh ??= requestRefresh().finally(() => { pendingRefresh = null; });
  return pendingRefresh;
}

export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const send = () => {
    const headers = new Headers(init.headers);
    if (init.body) headers.set('Content-Type', 'application/json');
    if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
    return fetch(path, { ...init, headers });
  };
  const res = await send();
  if (res.status !== 401 || !accessToken) return res;
  return (await refreshSession()) ? send() : res;
}

export async function errorMessage(res: Response, fallback = 'Une erreur est survenue'): Promise<string> {
  const data = await res.json().catch(() => null);
  return data?.message || data?.error || fallback;
}
