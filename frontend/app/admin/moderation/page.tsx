'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { FormError } from '../../../components/AuthShell';
import MemberShell from '../../../components/MemberShell';
import Modal, { PRIMARY, SECONDARY } from '../../../components/Modal';
import { useApiData } from '../../../lib/useApiData';
import { useMember } from '../../../lib/useMember';
import { useSubmit } from '../../../lib/useSubmit';

type Member = { id: string; name: string; role: string; bio: string; banned: boolean; suspendedUntil: string | null };
type Decision = 'dismissed' | 'warning' | 'suspension' | 'ban';
type Report = {
  id: string;
  reason: string;
  priority: boolean;
  details: string;
  decision: Decision | null;
  createdAt: string;
  decidedAt: string | null;
  author: Member | null; // null si le compte a été supprimé
  target: Member | null;
  messageCount: number;
  history: { reports: number; sanctions: number };
};
type Evidence = { from: 'author' | 'target'; text: string | null; createdAt: string };

const DECISIONS: { value: Decision; action: string; done: string; effect: string }[] = [
  { value: 'dismissed', action: 'Classer sans suite', done: 'Classé sans suite', effect: 'Aucune mesure n’est prise. L’auteur du signalement est informé qu’il a été examiné.' },
  { value: 'warning', action: 'Avertir', done: 'Avertissement', effect: 'La personne reçoit un avertissement par email.' },
  { value: 'suspension', action: 'Suspendre 7 jours', done: 'Suspension de 7 jours', effect: 'La personne est déconnectée tout de suite et ne peut plus se connecter pendant 7 jours.' },
  { value: 'ban', action: 'Fermer le compte', done: 'Compte fermé', effect: 'La personne est déconnectée tout de suite et ne pourra plus jamais se connecter.' },
];
const VIEWS = [{ value: 'pending', label: 'À traiter' }, { value: 'closed', label: 'Traités' }];
const DELETED = 'Compte supprimé';

const formatDate = (date: string) => new Date(date).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

function Messages({ report }: { report: Report }) {
  const { data, error } = useApiData<Evidence[]>(`/api/reports/${report.id}/messages`);
  return (
    <>
      <FormError message={error} />
      {!data && !error && <p className="text-sm text-zinc-600">Chargement…</p>}
      <ol className="flex flex-col gap-2 border-l-2 border-zinc-300 pl-4">
        {data?.map(({ from, text, createdAt }, index) => (
          <li key={index} className="text-sm leading-6 [overflow-wrap:anywhere]">
            <span className="font-semibold">{(from === 'author' ? report.author : report.target)?.name ?? DELETED}</span>{' '}
            <time dateTime={createdAt} className="text-xs text-zinc-600">{formatDate(createdAt)}</time>
            <p className="whitespace-pre-wrap">{text ?? <em>Message illisible</em>}</p>
          </li>
        ))}
      </ol>
    </>
  );
}

function DecisionForm({ report, decision, onDone, close }: { report: Report; decision: typeof DECISIONS[number]; onDone: () => void; close: () => void }) {
  const { error, sending, submit } = useSubmit(`/api/reports/${report.id}`, 'PATCH');

  const confirm = async () => {
    if (!await submit({ decision: decision.value })) return;
    close();
    onDone();
  };

  return (
    <>
      <p className="mb-5 text-sm leading-6 text-zinc-700">Signalement visant {report.target?.name ?? DELETED}. {decision.effect} Cette décision ne peut pas être annulée ici.</p>
      <FormError message={error} />
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={close} className={SECONDARY}>Annuler</button>
        <button type="button" onClick={confirm} disabled={sending} className={PRIMARY}>Confirmer</button>
      </div>
    </>
  );
}

function ReportCard({ report, onDecided }: { report: Report; onDecided: () => void }) {
  const [reading, setReading] = useState(false);
  const [choice, setChoice] = useState<typeof DECISIONS[number] | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const { target, author, history } = report;
  const past = history.reports - 1;

  return (
    <article aria-label={`${report.reason}, ${target?.name ?? DELETED}`} className="rounded-3xl border border-zinc-200 bg-white/80 p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 className="text-lg font-bold">{report.reason}</h2>
        <time dateTime={report.createdAt} className="text-sm text-zinc-600">{formatDate(report.createdAt)}</time>
      </div>
      {report.priority && !report.decision && <p className="text-sm font-bold text-rose-800">Prioritaire</p>}
      <dl className="mt-3 grid gap-x-4 gap-y-1 text-sm leading-6 sm:grid-cols-[auto_1fr]">
        <dt className="font-semibold">Personne signalée</dt>
        <dd>
          {target ? `${target.name} (${target.role})` : DELETED}
          {target?.banned && ', compte fermé'}
          {target?.suspendedUntil && `, suspendue jusqu’au ${formatDate(target.suspendedUntil)}`}
        </dd>
        <dt className="font-semibold">Antécédents</dt>
        <dd>{past > 0 ? `${past} autre${past > 1 ? 's' : ''} signalement${past > 1 ? 's' : ''}, ${history.sanctions} suivi${history.sanctions > 1 ? 's' : ''} d’une mesure` : 'Aucun autre signalement'}</dd>
        {target?.bio && <><dt className="font-semibold">Sa bio</dt><dd className="[overflow-wrap:anywhere]">{target.bio}</dd></>}
        <dt className="font-semibold">Signalé par</dt>
        <dd>{author?.name ?? DELETED}</dd>
        {report.details && <><dt className="font-semibold">Précisions</dt><dd className="whitespace-pre-wrap [overflow-wrap:anywhere]">{report.details}</dd></>}
      </dl>
      <div className="mt-4">
        {report.messageCount === 0 && <p className="text-sm text-zinc-600">Aucun message joint.</p>}
        {report.messageCount > 0 && (reading
          ? <Messages report={report} />
          : <button type="button" onClick={() => setReading(true)} className="min-h-11 text-sm font-semibold underline underline-offset-4">Lire les derniers messages ({report.messageCount})</button>)}
      </div>
      {report.decidedAt
        ? <p className="mt-4 text-sm font-semibold">{DECISIONS.find(({ value }) => value === report.decision)?.done ?? 'Clos : compte supprimé'}, le {formatDate(report.decidedAt)}</p>
        : (
          <div className="mt-4 flex flex-wrap gap-3 border-t border-zinc-200 pt-4">
            {DECISIONS.map((decision) => (
              <button key={decision.value} type="button" onClick={() => setChoice(decision)} className={SECONDARY}>{decision.action}</button>
            ))}
          </div>
        )}
      {choice && (
        <Modal dialog={dialog} title={`${choice.action} ?`} onClose={() => setChoice(null)}>
          <DecisionForm report={report} decision={choice} onDone={onDecided} close={() => dialog.current?.close()} />
        </Modal>
      )}
    </article>
  );
}

function Queue({ status }: { status: string }) {
  const { data, error, reload } = useApiData<{ total: number; reports: Report[] }>(`/api/reports?status=${status}`);
  return (
    <>
      <FormError message={error} />
      {!data && !error && <p className="text-zinc-600">Chargement…</p>}
      {data?.total === 0 && <p className="text-zinc-700">{status === 'pending' ? 'Aucun signalement à traiter.' : 'Aucun signalement traité.'}</p>}
      {data && data.total > data.reports.length && <p className="text-sm text-zinc-700">{data.reports.length} signalements affichés sur {data.total}.</p>}
      {data?.reports.map((report) => <ReportCard key={report.id} report={report} onDecided={reload} />)}
    </>
  );
}

export default function ModerationPage() {
  const user = useMember();
  const router = useRouter();
  const [status, setStatus] = useState('pending');
  const isAdmin = user?.role === 'Admin';

  useEffect(() => {
    if (user && !isAdmin) router.replace('/dashboard');
  }, [user, isAdmin, router]);

  if (!user || !isAdmin) return null;

  return (
    <MemberShell user={user} title="Modération">
      <div role="group" aria-label="Signalements affichés" className="flex gap-2">
        {VIEWS.map(({ value, label }) => (
          <button key={value} type="button" aria-pressed={status === value} onClick={() => setStatus(value)} className="h-11 rounded-full border border-zinc-300 bg-white px-4 text-sm font-semibold aria-pressed:border-zinc-900 aria-pressed:bg-zinc-900 aria-pressed:text-white">{label}</button>
        ))}
      </div>
      <Queue key={status} status={status} />
    </MemberShell>
  );
}
