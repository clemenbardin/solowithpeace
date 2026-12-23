'use client';

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { FormError } from '../../../components/AuthShell';
import ChatBubble from '../../../components/ChatBubble';
import MemberShell from '../../../components/MemberShell';
import SafetyActions from '../../../components/SafetyActions';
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
    <form onSubmit={submit} className="sticky bottom-0 -mx-4 border-t border-zinc-200 bg-[#F6F1E6] px-4 py-3">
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
          className="min-w-0 flex-1 resize-none rounded-2xl border border-zinc-300 bg-white px-4 py-2.5 leading-6 placeholder:text-zinc-500"
        />
        <button type="submit" disabled={sending || !text.trim()} className="h-11 rounded-full bg-zinc-900 px-5 text-sm font-bold text-white transition hover:bg-zinc-800 disabled:opacity-60">
          Envoyer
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
    <MemberShell user={user} title={person?.firstName ?? (error ? 'Conversation indisponible' : 'Chargement…')}>
      <div className="-mt-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        {contact && <p className="text-zinc-700">{whereAndWhen(contact)}</p>}
        <Link href="/contacts" className="py-1 text-sm font-semibold underline underline-offset-4">Tous mes contacts</Link>
      </div>
      {person && (
        <div className="-mt-6">
          <SafetyActions person={person} matchingId={matchId} onBlocked={() => router.replace('/contacts')} />
        </div>
      )}
      <FormError message={error} />
      {contact && person && (
        <>
          {page.hasMore && (
            <button type="button" onClick={loadOlder} className="self-center rounded-full border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold">
              Messages précédents
            </button>
          )}
          {!messages.length && (
            <p className="text-zinc-700">
              Présentez-vous et proposez un moment. Pour une première rencontre, préférez un lieu public et prévenez un proche.
            </p>
          )}
          <ul role="log" aria-label={`Conversation avec ${person.firstName}`} className="flex flex-col gap-3">
            {messages.map((message) => (
              <ChatBubble key={message.id} message={message} author={message.senderId === person.id ? person.firstName : null} showRead={message.id === lastRead} />
            ))}
          </ul>
          <p role="status" className="min-h-5 text-sm text-zinc-600">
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
