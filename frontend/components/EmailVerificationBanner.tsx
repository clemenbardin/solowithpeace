'use client';

import { useState } from 'react';
import { apiFetch, errorMessage } from '../lib/api';
import { LINK } from './ui';

export default function EmailVerificationBanner({ email }: { email: string }) {
  const [status, setStatus] = useState('');
  const [sending, setSending] = useState(false);

  const resend = async () => {
    setSending(true);
    try {
      const res = await apiFetch('/api/auth/resend-verification', { method: 'POST' });
      setStatus(res.ok ? 'Email envoyé. Pensez à regarder dans les indésirables.' : await errorMessage(res));
    } catch {
      setStatus('Connexion au serveur impossible. Réessayez.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-card bg-primary-soft px-5 py-3">
      <p role="status">{status || <>Confirmez votre adresse <strong>{email}</strong> avec le lien reçu par email.</>}</p>
      <button type="button" onClick={resend} disabled={sending} className={`${LINK} min-h-11 disabled:opacity-60`}>Renvoyer le lien</button>
    </div>
  );
}
