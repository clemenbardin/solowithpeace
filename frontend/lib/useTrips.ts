'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiFetch, errorMessage } from './api';
import type { Trip } from './trips';

export function useTrips(enabled: boolean) {
  const [trips, setTrips] = useState<Trip[] | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await apiFetch('/api/trips');
      if (!res.ok) throw new Error(await errorMessage(res));
      setTrips(await res.json());
      setError('');
    } catch (err) {
      setError(err instanceof Error && err.message !== 'Failed to fetch' ? err.message : 'Connexion au serveur impossible.');
    }
  }, []);

  useEffect(() => {
    if (enabled) void Promise.resolve().then(load);
  }, [enabled, load]);

  return { trips, error, reload: load };
}
