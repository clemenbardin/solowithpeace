'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { FormError } from '../../components/AuthShell';
import MemberShell from '../../components/MemberShell';
import ProfileCard from '../../components/ProfileCard';
import { apiFetch, errorMessage } from '../../lib/api';
import { whereAndWhen, type Contact } from '../../lib/matches';
import { useApiData } from '../../lib/useApiData';
import { useMember } from '../../lib/useMember';

const BUTTON = 'h-11 rounded-full px-6 text-sm font-bold transition disabled:opacity-60';

function Answer({ contact, onAnswered }: { contact: Contact; onAnswered: () => Promise<void> }) {
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  const answer = async (status: 'accepted' | 'declined') => {
    setError('');
    setSending(true);
    try {
      const res = await apiFetch(`/api/matchings/${contact.id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      if (res.ok) await onAnswered();
      else setError(await errorMessage(res));
    } catch {
      setError('Connexion au serveur impossible. Réessayez.');
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <FormError message={error} />
      <div className="flex flex-wrap gap-3">
        <button type="button" disabled={sending} onClick={() => answer('accepted')} className={`${BUTTON} bg-zinc-900 text-white hover:bg-zinc-800`}>Accepter</button>
        <button type="button" disabled={sending} onClick={() => answer('declined')} className={`${BUTTON} border border-zinc-300 bg-white hover:border-zinc-500`}>Refuser</button>
      </div>
      <p className="mt-3 text-xs text-zinc-600">Vous êtes libre de refuser. La personne ne pourra pas vous redemander.</p>
    </>
  );
}

function Group({ title, contacts, onBlocked, children }: { title: string; contacts: Contact[]; onBlocked: () => void; children: (contact: Contact) => ReactNode }) {
  if (!contacts.length) return null;
  return (
    <section>
      <h2 className="mb-4 text-xl font-bold">{title}</h2>
      <div className="flex flex-col gap-4">
        {contacts.map((contact) => (
          <ProfileCard key={contact.id} person={contact.person} score={contact.score} when={whereAndWhen(contact)} matchingId={contact.id} onBlocked={onBlocked}>
            {children(contact)}
          </ProfileCard>
        ))}
      </div>
    </section>
  );
}

function ConversationLink({ contact: { id, person, conversation } }: { contact: Contact }) {
  const unread = conversation?.unread ?? 0;
  return (
    <div className="flex flex-wrap items-center gap-4">
      <Link href={`/chat/${id}`} className={`${BUTTON} inline-flex items-center bg-zinc-900 text-white hover:bg-zinc-800`}>
        {conversation?.archived ? 'Relire la conversation' : `Écrire à ${person.firstName}`}
      </Link>
      {unread > 0 && <Note>{unread === 1 ? '1 nouveau message' : `${unread} nouveaux messages`}</Note>}
    </div>
  );
}

const Note = ({ children }: { children: ReactNode }) => <p className="text-sm font-semibold">{children}</p>;

export default function ContactsPage() {
  const user = useMember();
  const { data: contacts, error, reload } = useApiData<Contact[]>(user ? '/api/matchings' : null);

  if (!user) return null;

  const pick = (status: Contact['status'], direction?: Contact['direction']) =>
    contacts?.filter((contact) => contact.status === status && (!direction || contact.direction === direction)) ?? [];
  const sent = [...pick('pending', 'sent'), ...pick('declined', 'sent')];
  const isEmpty = contacts && !pick('pending').length && !pick('accepted').length && !sent.length;

  return (
    <MemberShell user={user} title="Mes contacts">
      <FormError message={error} />
      {!contacts && !error && <p className="text-zinc-600">Chargement…</p>}
      {isEmpty && (
        <p className="text-zinc-700">
          {user.role === 'Local'
            ? 'Aucune demande pour l’instant. Vous recevrez un email dès qu’un voyageur souhaitera vous rencontrer.'
            : 'Aucun contact pour l’instant. Ouvrez l’un de vos voyages pour découvrir les personnes compatibles.'}
        </p>
      )}
      <Group title="Demandes reçues" contacts={pick('pending', 'received')} onBlocked={reload}>
        {(contact) => <Answer contact={contact} onAnswered={reload} />}
      </Group>
      <Group title="Contacts acceptés" contacts={pick('accepted')} onBlocked={reload}>
        {(contact) => <ConversationLink contact={contact} />}
      </Group>
      <Group title="Demandes envoyées" contacts={sent} onBlocked={reload}>
        {(contact) => <Note>{contact.status === 'pending' ? 'En attente de réponse' : 'Demande refusée'}</Note>}
      </Group>
    </MemberShell>
  );
}
