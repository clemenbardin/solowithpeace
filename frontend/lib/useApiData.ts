'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiFetch, errorMessage } from './api';

// Charge une ressource de l'API. `path` à null suspend le chargement (accès pas encore confirmé).
export function useApiData<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!path) return;
    try {
      const res = await apiFetch(path);
      if (!res.ok) {
        setError(await errorMessage(res));
        return;
      }
      setData(await res.json());
      setError('');
    } catch {
      setError('Connexion au serveur impossible.');
    }
  }, [path]);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  return { data, error, reload: load };
}
