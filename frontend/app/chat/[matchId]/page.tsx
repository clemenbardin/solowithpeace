'use client';

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { SendHorizontal } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import { FormError } from '../../../components/AuthShell';
import Avatar from '../../../components/Avatar';
import ChatBubble from '../../../components/ChatBubble';
import MemberShell from '../../../components/MemberShell';
import SafetyActions from '../../../components/SafetyActions';
import { FIELD, PRIMARY, SECONDARY } from '../../../components/ui';
import { whereAndWhen } from '../../../lib/matches';
import { useConversation } from '../../../lib/useConversation';
import { useMember } from '../../../lib/useMember';

const MAX_LENGTH = 1000;

function Composer({ onSend, onTyping }: { onSend: (text: string) => Promise<string | null>; onTyping: () => void }) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);

  const submit = async (event?: FormEvent) => {
    event?.preventDefault();
    const message = text.trim();
    if (!message || sending) return;
    setSending(true);
    const failure = await onSend(message);
    setSending(false);
    setError(failure ?? '');
    if (!failure) setText(''); // en cas d'échec, le texte reste dans le champ
    field.current?.focus();
  };

  const sendOnEnter = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    void submit();
  };

  return (
    <form onSubmit={submit} className="sticky bottom-0 -mx-4 border-t border-line bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <FormError message={error} />
      <div className="flex items-end gap-2">
        <label htmlFor="message" className="sr-only">Votre message</label>
        <textarea
          id="message"
          ref={field}
          rows={2}
          maxLength={MAX_LENGTH}
          readOnly={sending}
          value={text}
          onChange={(event) => { setText(event.target.value); onTyping(); }}
          onKeyDown={sendOnEnter}
          placeholder="Votre message"
          className={`${FIELD} min-w-0 flex-1 resize-none leading-6`}
        />
        <button type="submit" disabled={sending || !text.trim()} className={PRIMARY}>
          <SendHorizontal aria-hidden="true" />Envoyer
        </button>
      </div>
    </form>
  );
}

export default function ChatPage() {
  const { matchId } = useParams<{ matchId: string }>();
  const router = useRouter();
  const user = useMember();
  const { page, error, connected, typing, send, notifyTyping, loadOlder } = useConversation(matchId, Boolean(user));
  const end = useRef<HTMLDivElement>(null);
  const lastId = page?.messages.at(-1)?.id;

  useEffect(() => {
    if (lastId) end.current?.scrollIntoView({ block: 'end' });
  }, [lastId]);

  if (!user) return null;

  const contact = page?.contact;
  const messages = page?.messages ?? [];
  const person = contact?.person;
  const lastRead = messages.findLast(({ senderId, readAt }) => senderId !== person?.id && readAt)?.id;

  return (
    <MemberShell
      user={user}
      title={person?.firstName ?? (error ? 'Conversation indisponible' : 'Chargement…')}
      intro={contact && whereAndWhen(contact)}
      lead={person && <Avatar person={person} />}
      back={{ href: '/contacts', label: 'Tous mes contacts' }}
    >
      {person && (
        <div className="-mt-7 border-b border-line pb-1">
          <SafetyActions person={person} matchingId={matchId} onBlocked={() => router.replace('/contacts')} />
        </div>
      )}
      <FormError message={error} />
      {contact && person && (
        <>
          {page.hasMore && (
            <button type="button" onClick={loadOlder} className={`${SECONDARY} self-center`}>
              Messages précédents
            </button>
          )}
          {!messages.length && (
            <p className="max-w-prose leading-7">
              Présentez-vous et proposez un moment. Pour une première rencontre, préférez un lieu public et prévenez un proche.
            </p>
          )}
          <ul role="log" aria-label={`Conversation avec ${person.firstName}`} className="flex flex-col gap-3">
            {messages.map((message) => (
              <ChatBubble key={message.id} message={message} author={message.senderId === person.id ? person.firstName : null} showRead={message.id === lastRead} />
            ))}
          </ul>
          <p role="status" className="min-h-5 text-sm text-muted">
            {!connected ? 'Connexion à la messagerie…' : typing ? `${person.firstName} écrit…` : ''}
          </p>
          <div ref={end} className="-mt-8 scroll-mb-32" />
          {contact.conversation?.archived
            ? <p className="font-semibold">Le séjour est terminé : cette conversation est en lecture seule. Elle sera supprimée 30 jours après la fin du séjour.</p>
            : <Composer onSend={send} onTyping={notifyTyping} />}
        </>
      )}
    </MemberShell>
  );
}
