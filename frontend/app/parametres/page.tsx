'use client';

import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { AuthShell, FormError, TextField } from '../../components/AuthShell';
import MemberShell from '../../components/MemberShell';
import Modal from '../../components/Modal';
import { DANGER, LINK, PRIMARY, SECONDARY } from '../../components/ui';
import { useAuth, type AuthUser } from '../../context/AuthContext';
import { apiFetch, errorMessage } from '../../lib/api';
import { useMember } from '../../lib/useMember';
import { useSubmit } from '../../lib/useSubmit';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-4 border-t border-line pt-6 md:grid-cols-[14rem_1fr] md:gap-10">
      <h2 className="text-xl font-bold">{title}</h2>
      <div className="max-w-prose">{children}</div>
    </section>
  );
}

function NameForm({ user }: { user: AuthUser }) {
  const { updateProfile } = useAuth();
  const [name, setName] = useState(user.name);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setSaved(false);
    setSaving(true);
    const result = await updateProfile({ name });
    setSaving(false);
    setError(result.success ? '' : result.error || 'Une erreur est survenue');
    setSaved(result.success);
  };

  return (
    <form onSubmit={save} className="flex max-w-md flex-col gap-4">
      <FormError message={error} />
      <TextField id="name" label="Nom" required maxLength={80} autoComplete="name" value={name} onChange={(event) => { setName(event.target.value); setSaved(false); }} />
      <p className="text-sm text-muted">Seul votre prénom est montré aux autres membres. Votre adresse : {user.email}</p>
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={saving} className={PRIMARY}>Enregistrer</button>
        <p role="status" className="text-sm font-semibold">{saved ? 'Nom enregistré' : ''}</p>
      </div>
    </form>
  );
}

function ExportButton() {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const download = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch('/api/users/me/export');
      if (!res.ok) {
        setError(await errorMessage(res));
        return;
      }
      const url = URL.createObjectURL(new Blob([JSON.stringify(await res.json(), null, 2)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'solowithpeace-mes-donnees.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError('Connexion au serveur impossible. Réessayez.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <FormError message={error} />
      <button type="button" onClick={download} disabled={loading} className={SECONDARY}>{loading ? 'Préparation…' : 'Télécharger mes données'}</button>
    </>
  );
}

function DeleteForm({ hasPassword, onDeleted, close }: { hasPassword: boolean; onDeleted: () => void; close: () => void }) {
  const { error, sending, submit } = useSubmit('/api/users/me', 'DELETE');
  const [password, setPassword] = useState('');

  const remove = async (event: FormEvent) => {
    event.preventDefault();
    if (await submit(hasPassword ? { password } : {})) onDeleted();
  };

  return (
    <form onSubmit={remove} className="flex flex-col gap-5">
      <p className="leading-6">
        Votre profil, vos voyages, vos contacts et vos conversations seront effacés tout de suite, y compris pour vos contacts. Personne ne pourra les récupérer.
      </p>
      {hasPassword && (
        <TextField id="delete-password" label="Votre mot de passe" type="password" required autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
      )}
      <div>
        <FormError message={error} />
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={close} className={SECONDARY}>Annuler</button>
          <button type="submit" disabled={sending} className={DANGER}>{sending ? 'Suppression…' : 'Supprimer définitivement'}</button>
        </div>
      </div>
    </form>
  );
}

export default function SettingsPage() {
  const user = useMember();
  const [confirming, setConfirming] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  if (deleted) {
    return (
      <AuthShell title="Votre compte est supprimé" subtitle="Vos données ont été effacées.">
        {/* Rechargement complet : plus rien du compte ne reste en mémoire. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className={LINK}>Retour à l’accueil</a>
      </AuthShell>
    );
  }
  if (!user) return null;

  return (
    <MemberShell user={user} title="Paramètres">
      <Section title="Mon identité">
        <NameForm user={user} />
        {user.role !== 'Admin' && (
          <p className="mt-6"><Link href="/onboarding/etape-1" className={LINK}>Modifier mon rôle, mes intérêts et ma bio</Link></p>
        )}
      </Section>
      <Section title="Mes données">
        <p className="mb-4 leading-7">
          Récupérez une copie de votre profil, de vos voyages et des messages que vous avez envoyés. Leur utilisation est décrite dans la <Link href="/confidentialite" className={LINK}>politique de confidentialité</Link>.
        </p>
        <ExportButton />
      </Section>
      <Section title="Sécurité et aide">
        <ul className="flex flex-col gap-1">
          {user.role !== 'Admin' && <li><Link href="/signalements" className={`${LINK} inline-block py-2`}>Mes signalements</Link></li>}
          <li><Link href="/aide" className={`${LINK} inline-block py-2`}>Aide</Link></li>
          <li><Link href="/mentions-legales" className={`${LINK} inline-block py-2`}>Mentions légales</Link></li>
        </ul>
      </Section>
      {user.role !== 'Admin' && (
        <Section title="Supprimer mon compte">
          <p className="mb-4 leading-7">
            {user.role === 'Local' ? <>Pour une simple pause, <Link href="/voyages" className={LINK}>masquez votre profil</Link>. </> : ''}La suppression est immédiate et définitive.
          </p>
          <button type="button" onClick={() => setConfirming(true)} className={SECONDARY}>Supprimer mon compte</button>
        </Section>
      )}
      {confirming && (
        <Modal dialog={dialog} title="Supprimer votre compte ?" onClose={() => setConfirming(false)}>
          <DeleteForm hasPassword={user.hasPassword} onDeleted={() => setDeleted(true)} close={() => dialog.current?.close()} />
        </Modal>
      )}
    </MemberShell>
  );
}
