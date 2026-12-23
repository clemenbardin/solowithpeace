'use client';

import { useState } from 'react';
import { apiFetch, errorMessage } from './api';

// Envoie une action et garde son état. `submit` renvoie true si le serveur l'a acceptée.
export function useSubmit(path: string, method = 'POST') {
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  const submit = async (body?: object) => {
    setError('');
    setSending(true);
    try {
      const res = await apiFetch(path, { method, ...(body && { body: JSON.stringify(body) }) });
      if (!res.ok) setError(await errorMessage(res));
      return res.ok;
    } catch {
      setError('Connexion au serveur impossible. Réessayez.');
      return false;
    } finally {
      setSending(false);
    }
  };
  return { error, sending, submit };
}
