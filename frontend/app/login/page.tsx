'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { homePathFor, useAuth, type AuthResult } from '../../context/AuthContext';
import { AuthShell, FormError, PasswordField, PrimaryButton, TextField } from '../../components/AuthShell';
import GoogleSignInButton from '../../components/GoogleSignInButton';
import { LINK } from '../../components/ui';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login, loginWithGoogle } = useAuth();
  const router = useRouter();

  const handleAuthResult = useCallback((result: AuthResult) => {
    if (result.success) {
      router.push(homePathFor(result.user));
      return;
    }
    if (result.statusCode === 503) {
      router.push('/maintenance');
      return;
    }
    setError(result.error || 'Une erreur est survenue');
  }, [router]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const result = await login(email, password);
    setLoading(false);
    handleAuthResult(result);
  };

  const handleGoogleCredential = useCallback(async (idToken: string) => {
    setError('');
    setLoading(true);
    const result = await loginWithGoogle(idToken);
    setLoading(false);
    handleAuthResult(result);
  }, [loginWithGoogle, handleAuthResult]);

  return (
    <AuthShell title="Connexion" subtitle="Retrouvez vos voyages et vos conversations.">
      <FormError message={error} />
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <TextField id="email" label="Email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <PasswordField id="password" label="Mot de passe" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <PrimaryButton type="submit" disabled={loading}>{loading ? 'Connexion…' : 'Se connecter'}</PrimaryButton>
        <Link href="/mot-de-passe-oublie" className={`${LINK} self-start py-2 text-sm`}>Mot de passe oublié ?</Link>
      </form>
      <GoogleSignInButton disabled={loading} onCredential={handleGoogleCredential} onError={setError} />
      <p className="mt-8 text-sm">Pas encore de compte ? <Link href="/register" className={LINK}>Créer un compte</Link></p>

      {/* Comptes de démo, créés par le seed : jamais affichés hors développement */}
      {process.env.NODE_ENV === 'development' && (
        <div className="mt-6 rounded-card bg-mist p-4 text-sm leading-6">
          <p className="font-semibold">Comptes de démo</p>
          <p>admin@admin.com : admin</p>
          <p>user@user.com : user</p>
          <p>alice@example.com : alice123</p>
        </div>
      )}
    </AuthShell>
  );
}
