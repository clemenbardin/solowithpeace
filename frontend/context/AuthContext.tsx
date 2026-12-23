'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { apiFetch, refreshSession, setAccessToken, type Session } from '../lib/api';

export type Preferences = {
  timeSlots: string[];
  activityTypes: string[];
  groupSize: string | null;
};

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  role: string;
  avatar_initials?: string;
  bio: string;
  interests: string[];
  preferences: Preferences;
  local: { city: string; weekdays: string[]; paused: boolean } | null;
  hasPassword: boolean;
  emailVerified: boolean;
  hasConsented: boolean;
  onboardingCompleted: boolean;
  createdAt?: string;
};

export type AuthResult = {
  success: boolean;
  user?: AuthUser;
  error?: string;
  statusCode?: number;
};

export type ProfileUpdate = Partial<Pick<AuthUser, 'name' | 'role' | 'bio' | 'interests' | 'preferences' | 'local'>> & {
  consent?: true;
  completeOnboarding?: true;
};

type AuthContextValue = {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthResult>;
  loginWithGoogle: (idToken: string, consent?: boolean) => Promise<AuthResult>;
  register: (data: { email: string; password: string; name: string; consent: boolean }) => Promise<AuthResult>;
  updateProfile: (changes: ProfileUpdate) => Promise<AuthResult>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export const homePathFor = (user?: AuthUser | null) =>
  !user || user.onboardingCompleted || user.role === 'Admin' ? '/dashboard' : '/onboarding/etape-1';

async function send<T>(path: string, method: string, body: unknown): Promise<{ data?: T; failure?: AuthResult }> {
  try {
    const res = await apiFetch(path, { method, body: JSON.stringify(body) });
    const data = await res.json();
    if (res.ok) return { data };
    return { failure: { success: false, error: data.message || data.error, statusCode: res.status } };
  } catch {
    return { failure: { success: false, error: 'Connexion au serveur impossible. Réessayez.' } };
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    localStorage.removeItem('token'); // ancien stockage du JWT
    refreshSession().then((session) => {
      if (session) setUser(session.user);
      setLoading(false);
    });
  }, []);

  const openSession = useCallback(async (path: string, body: unknown): Promise<AuthResult> => {
    setAccessToken(null);
    const { data, failure } = await send<Session>(path, 'POST', body);
    if (!data) return failure!;
    setAccessToken(data.token);
    setUser(data.user);
    return { success: true, user: data.user };
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    loading,
    login: (email, password) => openSession('/api/auth/login', { email, password }),
    loginWithGoogle: (idToken, consent) => openSession('/api/auth/google', { idToken, consent }),
    register: (data) => openSession('/api/auth/register', data),
    updateProfile: async (changes) => {
      const { data, failure } = await send<AuthUser>('/api/users/me', 'PATCH', changes);
      if (!data) return failure!;
      setUser(data);
      return { success: true, user: data };
    },
    logout: async () => {
      await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
      setAccessToken(null);
      setUser(null);
    },
  }), [user, loading, openSession]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth doit être utilisé dans un AuthProvider');
  }
  return context;
}
