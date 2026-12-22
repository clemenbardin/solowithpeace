'use client';

import { useState } from 'react';
import Link from 'next/link';
import { apiFetch, errorMessage } from '../../lib/api';
import { AuthShell, FormError, PrimaryButton, TextField } from '../../components/AuthShell';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setSending(true);
    try {
      const res = await apiFetch('/api/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) });
      if (res.ok) setSent(true);
      else setError(await errorMessage(res));
    } catch {
      setError('Connexion au serveur impossible. Réessayez.');
    } finally {
      setSending(false);
    }
  };

  if (sent) {
    return (
      <AuthShell title="Vérifiez vos emails">
        <p role="status" className="text-sm text-zinc-700">
          Si un compte existe pour <strong>{email}</strong>, un lien valable 1 heure vient d’être envoyé. Pensez à regarder dans les indésirables.
        </p>
        <Link href="/login" className="mt-6 inline-block text-sm font-semibold underline underline-offset-2">Retour à la connexion</Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Mot de passe oublié" subtitle="Nous vous enverrons un lien pour en choisir un nouveau.">
      <FormError message={error} />
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <TextField id="email" label="Email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <PrimaryButton type="submit" disabled={sending}>{sending ? 'Envoi…' : 'Envoyer le lien'}</PrimaryButton>
      </form>
    </AuthShell>
  );
}
