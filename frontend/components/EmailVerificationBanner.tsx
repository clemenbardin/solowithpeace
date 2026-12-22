'use client';

import { useState } from 'react';
import { apiFetch, errorMessage } from '../lib/api';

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
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 text-sm text-amber-950">
      <p role="status">{status || <>Confirmez votre adresse <strong>{email}</strong> avec le lien reçu par email.</>}</p>
      <button type="button" onClick={resend} disabled={sending} className="font-semibold underline underline-offset-2 disabled:opacity-60">Renvoyer le lien</button>
    </div>
  );
}
