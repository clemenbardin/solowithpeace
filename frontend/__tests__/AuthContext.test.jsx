import { act, renderHook, waitFor } from '@testing-library/react';
import { AuthProvider, homePathFor, useAuth } from '../context/AuthContext';
import { apiFetch, setAccessToken } from '../lib/api';

const USER = { id: '1', email: 'lea@test.com', name: 'Léa', role: 'Voyageur', onboardingCompleted: true };
const reply = (status, body) => ({ status, ok: status < 300, json: async () => body });
const session = (token) => reply(200, { token, user: USER });
const authHeader = (call) => call[1].headers?.get?.('Authorization') ?? null;

const setup = async (...responses) => {
  global.fetch = jest.fn();
  responses.forEach((response) => global.fetch.mockResolvedValueOnce(response));
  const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });
  await waitFor(() => expect(result.current.loading).toBe(false));
  return result;
};

beforeEach(() => {
  localStorage.clear();
  setAccessToken(null);
});

describe('restauration de session', () => {
  it('récupère la session depuis le cookie et supprime l’ancien token stocké', async () => {
    localStorage.setItem('token', 'ancien-jwt');
    const result = await setup(session('t1'));
    expect(global.fetch).toHaveBeenCalledWith('/api/auth/refresh', { method: 'POST' });
    expect(result.current.user).toEqual(USER);
    expect(localStorage).toHaveLength(0);
  });

  it.each([[reply(204)], [reply(401, {})]])('reste déconnecté sans session valide', async (response) => {
    expect((await setup(response)).current.user).toBeNull();
  });

  it('reste déconnecté si le serveur est injoignable', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('réseau'));
    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.user).toBeNull();
  });
});

describe('connexion', () => {
  it('garde le token en mémoire, jamais dans le stockage du navigateur', async () => {
    const result = await setup(reply(204), session('t1'), reply(200, {}));
    let outcome;
    await act(async () => { outcome = await result.current.login('lea@test.com', 'secret'); });
    expect(outcome).toEqual({ success: true, user: USER });
    expect(localStorage).toHaveLength(0);
    await apiFetch('/api/users/me');
    expect(authHeader(global.fetch.mock.calls[2])).toBe('Bearer t1');
  });

  it.each([
    ['register', [{ email: 'a', password: 'b', name: 'c', consent: true }], '/api/auth/register'],
    ['loginWithGoogle', ['id-token', true], '/api/auth/google'],
  ])('%s remonte l’erreur de l’API', async (method, args, path) => {
    const result = await setup(reply(204), reply(409, { message: 'Déjà pris' }));
    let outcome;
    await act(async () => { outcome = await result.current[method](...args); });
    expect(global.fetch.mock.calls[1][0]).toBe(path);
    expect(outcome).toEqual({ success: false, error: 'Déjà pris', statusCode: 409 });
    expect(result.current.user).toBeNull();
  });

  it('signale une panne réseau sans planter', async () => {
    const result = await setup(reply(204));
    global.fetch.mockRejectedValueOnce(new Error('réseau'));
    let outcome;
    await act(async () => { outcome = await result.current.login('a', 'b'); });
    expect(outcome.error).toMatch(/Connexion au serveur impossible/);
  });

  it('met à jour le profil puis se déconnecte', async () => {
    const result = await setup(session('t1'), reply(200, { ...USER, bio: 'Salut' }), reply(204));
    await act(async () => { await result.current.updateProfile({ bio: 'Salut' }); });
    expect(result.current.user.bio).toBe('Salut');
    await act(async () => { await result.current.logout(); });
    expect(global.fetch).toHaveBeenLastCalledWith('/api/auth/logout', { method: 'POST' });
    expect(result.current.user).toBeNull();
  });
});

describe('apiFetch', () => {
  it('renouvelle une seule fois la session pour plusieurs appels expirés, puis les rejoue', async () => {
    setAccessToken('expiré');
    global.fetch = jest.fn(async (path, init) => {
      if (path === '/api/auth/refresh') return session('neuf');
      return init.headers.get('Authorization') === 'Bearer neuf' ? reply(200, {}) : reply(401, {});
    });
    const results = await Promise.all([apiFetch('/api/a'), apiFetch('/api/b')]);
    expect(results.map((r) => r.status)).toEqual([200, 200]);
    expect(global.fetch.mock.calls.filter(([path]) => path === '/api/auth/refresh')).toHaveLength(1);
  });

  it('renvoie le 401 si la session ne peut pas être renouvelée', async () => {
    setAccessToken('expiré');
    global.fetch = jest.fn().mockResolvedValue(reply(401, {}));
    expect((await apiFetch('/api/a')).status).toBe(401);
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });
});

it.each([
  [{ role: 'Voyageur', onboardingCompleted: false }, '/onboarding/etape-1'],
  [{ role: 'Voyageur', onboardingCompleted: true }, '/dashboard'],
  [{ role: 'Admin', onboardingCompleted: false }, '/dashboard'],
])('homePathFor(%j) = %s', (user, path) => expect(homePathFor(user)).toBe(path));

it('useAuth exige un AuthProvider', () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  expect(() => renderHook(() => useAuth())).toThrow(/AuthProvider/);
  console.error.mockRestore();
});
