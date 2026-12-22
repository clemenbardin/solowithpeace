'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useAuth } from '../../context/AuthContext';
import { apiFetch, errorMessage } from '../../lib/api';
import { AuthShell, FormError, PrimaryButton } from '../../components/AuthShell';

// Un clic est demandé : les antivirus de messagerie ouvrent les liens et consommeraient le token à usage unique.
function VerifyEmail() {
  const token = useSearchParams().get('token') || '';
  const { user, loading } = useAuth();
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);

  const confirm = async () => {
    setError('');
    setSending(true);
    try {
      const res = await apiFetch('/api/auth/verify-email', { method: 'POST', body: JSON.stringify({ token }) });
      if (res.ok) setDone(true);
      else setError(await errorMessage(res));
    } catch {
      setError('Connexion au serveur impossible. Réessayez.');
    } finally {
      setSending(false);
    }
  };

  if (done) {
    return (
      <AuthShell title="Adresse confirmée">
        <p role="status" className="text-sm text-zinc-700">Merci, votre adresse email est confirmée.</p>
        {/* Rechargement complet : le profil en mémoire indique encore une adresse non confirmée. */}
        <a href="/dashboard" className="mt-6 inline-block text-sm font-semibold underline underline-offset-2">Continuer</a>
      </AuthShell>
    );
  }

  if (loading) return <AuthShell title="Chargement…">{null}</AuthShell>;

  if (!user) {
    return (
      <AuthShell title="Connectez-vous pour confirmer">
        <p className="text-sm text-zinc-700">
          Connectez-vous avec le mot de passe choisi à l’inscription, puis rouvrez le lien reçu par email.
          Si vous n’avez pas créé de compte, ignorez cet email.
        </p>
        <Link href="/login" className="mt-6 inline-block text-sm font-semibold underline underline-offset-2">Se connecter</Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Confirmez votre adresse email" subtitle={`Compte : ${user.email}`}>
      <FormError message={error} />
      <PrimaryButton type="button" onClick={confirm} disabled={sending}>{sending ? 'Confirmation…' : 'Confirmer mon adresse'}</PrimaryButton>
      {error && <p className="mt-4 text-sm text-zinc-700">Vous pouvez demander un nouveau lien depuis votre <Link href="/dashboard" className="font-semibold underline underline-offset-2">tableau de bord</Link>.</p>}
    </AuthShell>
  );
}

export default function VerifyEmailPage() {
  return <Suspense><VerifyEmail /></Suspense>;
}
