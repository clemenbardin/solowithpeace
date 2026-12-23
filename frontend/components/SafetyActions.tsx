'use client';

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode, type RefObject } from 'react';
import { apiFetch, errorMessage } from '../lib/api';
import type { Person } from '../lib/matches';
import { OTHER_REASON, REPORT_REASONS } from '../lib/moderation';
import { FormError } from './AuthShell';

const BUTTON = 'h-11 rounded-full px-6 text-sm font-bold transition disabled:opacity-60';
const PRIMARY = `${BUTTON} bg-zinc-900 text-white hover:bg-zinc-800`;
const SECONDARY = `${BUTTON} border border-zinc-300 bg-white hover:border-zinc-500`;
const LINK = 'min-h-11 text-sm font-semibold text-zinc-700 underline underline-offset-4 hover:text-zinc-900';

// Fermer passe toujours par close() : le navigateur rend alors le focus au bouton d'origine.
function Modal({ dialog, title, onClose, children }: { dialog: RefObject<HTMLDialogElement | null>; title: string; onClose: () => void; children: ReactNode }) {
  const titleId = useId();

  useEffect(() => { dialog.current?.showModal(); }, [dialog]);

  return (
    <dialog ref={dialog} aria-labelledby={titleId} onClose={onClose} className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl bg-white p-6 text-zinc-900 backdrop:bg-zinc-900/50">
      <h2 id={titleId} className="mb-4 text-xl font-bold">{title}</h2>
      {children}
    </dialog>
  );
}

// Envoie une action de sécurité et garde son état. `submit` renvoie true si le serveur l'a acceptée.
function useSubmit(path: string) {
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  const submit = async (body?: object) => {
    setError('');
    setSending(true);
    try {
      const res = await apiFetch(path, { method: 'POST', ...(body && { body: JSON.stringify(body) }) });
      if (!res.ok) setError(await errorMessage(res));
      return res.ok;
    } catch {
      setError('Connexion au serveur impossible. Réessayez.');
      return false;
    } finally {
      setSending(false);
    }
  };
  return { error, sending, submit };
}

function BlockForm({ person, onDone, close }: { person: Person; onDone: () => void; close: () => void }) {
  const { error, sending, submit } = useSubmit(`/api/blocks/${encodeURIComponent(person.id)}`);

  const block = async () => {
    if (!await submit()) return;
    onDone();
    close();
  };

  return (
    <>
      <p className="mb-5 text-sm leading-6 text-zinc-700">
        Vous ne verrez plus {person.firstName}, qui ne vous verra plus non plus. Si vous avez une conversation, elle sera fermée pour vous deux. Ce choix est définitif.
      </p>
      <FormError message={error} />
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={close} className={SECONDARY}>Annuler</button>
        <button type="button" onClick={block} disabled={sending} className={PRIMARY}>{sending ? 'Blocage…' : 'Bloquer'}</button>
      </div>
    </>
  );
}

function ReportForm({ person, matchingId, onBlocked, close }: { person: Person; matchingId?: string; onBlocked: () => void; close: () => void }) {
  const { error, sending, submit } = useSubmit('/api/reports');
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [block, setBlock] = useState(false);
  const [sent, setSent] = useState(false);
  const detailsId = useId();

  const report = async (event: FormEvent) => {
    event.preventDefault();
    const text = details.trim();
    if (!await submit({ userId: person.id, reason, block, ...(matchingId && { matchingId }), ...(text && { details: text }) })) return;
    if (block) onBlocked();
    setSent(true);
  };

  if (sent) {
    return (
      <>
        <p role="status" className="mb-5 text-sm leading-6 text-zinc-700">
          Merci, votre signalement est enregistré. Nous ne prévenons pas {person.firstName}.{block && ' Le blocage est actif.'}
        </p>
        <button type="button" autoFocus onClick={close} className={PRIMARY}>Fermer</button>
      </>
    );
  }

  return (
    <form onSubmit={report} className="flex flex-col gap-5">
      <p className="text-sm leading-6 text-zinc-700">En cas de danger immédiat, appelez le 112.</p>
      <fieldset className="flex flex-col">
        <legend className="mb-1 text-sm font-semibold">Que s’est-il passé ?</legend>
        {REPORT_REASONS.map((value) => (
          <label key={value} className="flex min-h-11 items-center gap-3 text-sm">
            <input type="radio" name="reason" required value={value} checked={reason === value} onChange={() => setReason(value)} className="h-5 w-5 accent-zinc-900" />
            {value}
          </label>
        ))}
      </fieldset>
      <div>
        <label htmlFor={detailsId} className="text-sm font-semibold">Précisions{reason === OTHER_REASON ? '' : ' (facultatif)'}</label>
        <textarea
          id={detailsId}
          rows={3}
          maxLength={1000}
          required={reason === OTHER_REASON}
          value={details}
          onChange={(event) => setDetails(event.target.value)}
          className="mt-1 w-full rounded-xl border border-zinc-300 px-4 py-2.5 leading-6"
        />
      </div>
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" checked={block} onChange={(event) => setBlock(event.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-zinc-900" />
        Bloquer aussi {person.firstName}, définitivement
      </label>
      <div>
        <FormError message={error} />
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={close} className={SECONDARY}>Annuler</button>
          <button type="submit" disabled={sending} className={PRIMARY}>{sending ? 'Envoi…' : 'Envoyer le signalement'}</button>
        </div>
      </div>
    </form>
  );
}

// `onBlocked` est appelé une fois la fenêtre fermée : la page peut alors retirer la personne.
export default function SafetyActions({ person, matchingId, onBlocked }: { person: Person; matchingId?: string; onBlocked: () => void }) {
  const [open, setOpen] = useState<'report' | 'block' | null>(null);
  const blocked = useRef(false);
  const dialog = useRef<HTMLDialogElement>(null);

  const close = () => dialog.current?.close();
  const markBlocked = () => { blocked.current = true; };
  const handleClose = () => {
    setOpen(null);
    if (blocked.current) onBlocked();
  };

  return (
    <div className="flex flex-wrap gap-x-5">
      <button type="button" onClick={() => setOpen('report')} aria-label={`Signaler ${person.firstName}`} className={LINK}>Signaler</button>
      <button type="button" onClick={() => setOpen('block')} aria-label={`Bloquer ${person.firstName}`} className={LINK}>Bloquer</button>
      {open === 'report' && (
        <Modal dialog={dialog} title={`Signaler ${person.firstName}`} onClose={handleClose}>
          <ReportForm person={person} matchingId={matchingId} onBlocked={markBlocked} close={close} />
        </Modal>
      )}
      {open === 'block' && (
        <Modal dialog={dialog} title={`Bloquer ${person.firstName} ?`} onClose={handleClose}>
          <BlockForm person={person} onDone={markBlocked} close={close} />
        </Modal>
      )}
    </div>
  );
}
