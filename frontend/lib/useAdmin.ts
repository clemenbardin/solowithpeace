'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useMember } from './useMember';

// Réserve une page aux administrateurs ; l'API vérifie le rôle de son côté.
export function useAdmin() {
  const user = useMember();
  const router = useRouter();
  const isAdmin = user?.role === 'Admin';

  useEffect(() => {
    if (user && !isAdmin) router.replace('/dashboard');
  }, [user, isAdmin, router]);

  return isAdmin ? user : null;
}
