'use client';

import { useId, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Ban, Flag } from 'lucide-react';
import type { Person } from '../lib/matches';
import { OTHER_REASON, REPORT_REASONS } from '../lib/moderation';
import { useSubmit } from '../lib/useSubmit';
import { FormError } from './AuthShell';
import Modal from './Modal';
import { DANGER, FIELD, LINK, PRIMARY, SECONDARY } from './ui';

const ACTION = 'inline-flex min-h-11 items-center gap-2 text-sm font-semibold hover:underline underline-offset-4';

function BlockForm({ person, onDone, close }: { person: Person; onDone: () => void; close: () => void }) {
  const { error, sending, submit } = useSubmit(`/api/blocks/${encodeURIComponent(person.id)}`);

  const block = async () => {
    if (!await submit()) return;
    onDone();
    close();
  };

  return (
    <>
      <p className="mb-5 leading-6">
        Vous ne verrez plus {person.firstName}, qui ne vous verra plus non plus. Si vous avez une conversation, elle sera fermée pour vous deux. Ce choix est définitif.
      </p>
      <FormError message={error} />
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={close} className={SECONDARY}>Annuler</button>
        <button type="button" onClick={block} disabled={sending} className={DANGER}>{sending ? 'Blocage…' : 'Bloquer'}</button>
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
        <p role="status" className="mb-5 leading-6">
          Merci, votre signalement est enregistré. Nous ne prévenons pas {person.firstName}.{block && ' Le blocage est actif.'} Suivez son examen dans <Link href="/signalements" className={LINK}>Mes signalements</Link>.
        </p>
        <button type="button" autoFocus onClick={close} className={PRIMARY}>Fermer</button>
      </>
    );
  }

  return (
    <form onSubmit={report} className="flex flex-col gap-5">
      <p className="leading-6">En cas de danger immédiat, appelez le 112.</p>
      <fieldset className="flex flex-col">
        <legend className="mb-1 text-sm font-semibold">Que s’est-il passé ?</legend>
        {REPORT_REASONS.map((value) => (
          <label key={value} className="flex min-h-11 items-center gap-3 text-sm">
            <input type="radio" name="reason" required value={value} checked={reason === value} onChange={() => setReason(value)} className="h-5 w-5 accent-primary" />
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
          className={`${FIELD} mt-1`}
        />
      </div>
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" checked={block} onChange={(event) => setBlock(event.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-primary" />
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
    <div className="flex flex-wrap gap-x-6">
      <button type="button" onClick={() => setOpen('report')} aria-label={`Signaler ${person.firstName}`} className={`${ACTION} text-danger`}><Flag aria-hidden="true" />Signaler</button>
      <button type="button" onClick={() => setOpen('block')} aria-label={`Bloquer ${person.firstName}`} className={ACTION}><Ban aria-hidden="true" />Bloquer</button>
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
