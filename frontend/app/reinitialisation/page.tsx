'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { apiFetch, errorMessage } from '../../lib/api';
import { AuthShell, FormError, PrimaryButton, TextField } from '../../components/AuthShell';

function ResetPasswordForm() {
  const token = useSearchParams().get('token') || '';
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const res = await apiFetch('/api/auth/reset-password', { method: 'POST', body: JSON.stringify({ token, password }) });
      if (res.ok) setDone(true);
      else setError(await errorMessage(res));
    } catch {
      setError('Connexion au serveur impossible. Réessayez.');
    } finally {
      setSaving(false);
    }
  };

  if (done) {
    return (
      <AuthShell title="Mot de passe modifié">
        <p role="status" className="text-sm text-zinc-700">Par sécurité, tous vos appareils ont été déconnectés.</p>
        <Link href="/login" className="mt-6 inline-block text-sm font-semibold underline underline-offset-2">Se connecter</Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Nouveau mot de passe">
      <FormError message={error} />
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <TextField id="password" label="Nouveau mot de passe" type="password" autoComplete="new-password" minLength={8} required placeholder="Min. 8 caractères" value={password} onChange={(e) => setPassword(e.target.value)} />
        <PrimaryButton type="submit" disabled={saving}>{saving ? 'Enregistrement…' : 'Enregistrer'}</PrimaryButton>
      </form>
      <Link href="/mot-de-passe-oublie" className="mt-6 inline-block text-sm font-semibold underline underline-offset-2">Demander un nouveau lien</Link>
    </AuthShell>
  );
}

export default function ResetPasswordPage() {
  return <Suspense><ResetPasswordForm /></Suspense>;
}
