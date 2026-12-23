'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { homePathFor, useAuth } from '../../context/AuthContext';
import { AuthShell, ConsentCheckbox, FormError, PasswordField, PrimaryButton, TextField } from '../../components/AuthShell';
import GoogleSignInButton from '../../components/GoogleSignInButton';
import { LINK } from '../../components/ui';

const CONSENT_ERROR = 'Acceptez la politique de confidentialité pour créer un compte.';

export default function RegisterPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { register, loginWithGoogle } = useAuth();
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');

    if (password !== confirm) {
      setError('Les mots de passe ne correspondent pas');
      return;
    }
    if (password.length < 8) {
      setError('Le mot de passe doit faire au moins 8 caractères');
      return;
    }
    if (!consent) {
      setError(CONSENT_ERROR);
      return;
    }

    setLoading(true);
    const result = await register({ email, password, name, consent });
    setLoading(false);

    if (result.success) {
      router.push(homePathFor(result.user));
    } else {
      setError(result.error || 'Une erreur est survenue');
    }
  };

  const handleGoogleCredential = useCallback(async (idToken: string) => {
    if (!consent) {
      setError(CONSENT_ERROR);
      return;
    }
    setError('');
    setLoading(true);
    const result = await loginWithGoogle(idToken, consent);
    setLoading(false);
    if (result.success) {
      router.push(homePathFor(result.user));
      return;
    }
    if (result.statusCode === 503) {
      router.push('/maintenance');
      return;
    }
    setError(result.error || 'Une erreur est survenue');
  }, [loginWithGoogle, router, consent]);

  return (
    <AuthShell title="Créer un compte" subtitle="Trois minutes suffisent, profil compris. C’est gratuit.">
      <FormError message={error} />
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <TextField id="name" label="Nom" required maxLength={80} autoComplete="name" hint="Les autres membres ne voient que votre prénom." value={name} onChange={(e) => setName(e.target.value)} />
        <TextField id="email" label="Email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <PasswordField id="password" label="Mot de passe" required autoComplete="new-password" hint="8 caractères au minimum." value={password} onChange={(e) => setPassword(e.target.value)} />
        <TextField id="confirm" label="Confirmez le mot de passe" type="password" required autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        <ConsentCheckbox checked={consent} onChange={setConsent} />
        <PrimaryButton type="submit" disabled={loading}>{loading ? 'Création…' : 'Créer mon compte'}</PrimaryButton>
      </form>
      <GoogleSignInButton disabled={loading} onCredential={handleGoogleCredential} onError={setError} />
      <p className="mt-8 text-sm">Déjà un compte ? <Link href="/login" className={LINK}>Se connecter</Link></p>
    </AuthShell>
  );
}
