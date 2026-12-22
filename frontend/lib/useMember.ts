'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { homePathFor, useAuth } from '../context/AuthContext';

// Réserve une page aux membres dont le profil est complet. Renvoie null tant que l'accès n'est pas confirmé.
export function useMember() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const redirect = loading ? null : !user ? '/login' : homePathFor(user) === '/dashboard' ? null : homePathFor(user);

  useEffect(() => {
    if (redirect) router.replace(redirect);
  }, [redirect, router]);

  return redirect ? null : user;
}
