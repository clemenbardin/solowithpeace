'use client';

import { CircleCheck, Clock } from 'lucide-react';
import { FormError } from '../../components/AuthShell';
import MemberShell from '../../components/MemberShell';
import { useApiData } from '../../lib/useApiData';
import { useMember } from '../../lib/useMember';

type OwnReport = { id: string; reason: string; details: string; createdAt: string; examined: boolean; firstName: string | null };

const formatDate = (date: string) => new Date(date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

export default function ReportsPage() {
  const user = useMember();
  const { data: reports, error } = useApiData<OwnReport[]>(user ? '/api/reports/mine' : null);

  if (!user) return null;

  return (
    <MemberShell
      user={user}
      title="Mes signalements"
      intro="Un administrateur examine chaque signalement. Par respect de la vie privée, nous ne communiquons pas la mesure prise. En cas de danger immédiat, appelez le 112."
      back={{ href: '/parametres', label: 'Paramètres' }}
    >
      <FormError message={error} />
      {!reports && !error && <p className="text-muted">Chargement…</p>}
      {reports?.length === 0 && <p>Vous n’avez signalé personne. Le bouton « Signaler » se trouve en bas de chaque profil et en haut de chaque conversation.</p>}
      {Boolean(reports?.length) && (
        <ul className="divide-y divide-line border-y border-line">
          {reports?.map(({ id, reason, details, createdAt, examined, firstName }) => (
            <li key={id} className="flex flex-col gap-1 py-5">
              <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
                <h2 className="font-semibold">{firstName ?? 'Compte supprimé'}, {reason.toLowerCase()}</h2>
                <p className={`flex items-center gap-1.5 text-sm font-semibold ${examined ? 'text-success' : ''}`}>
                  {examined ? <CircleCheck aria-hidden="true" /> : <Clock aria-hidden="true" />}
                  {examined ? 'Examiné' : 'En attente d’examen'}
                </p>
              </div>
              <p className="text-sm text-muted">Envoyé le <time dateTime={createdAt}>{formatDate(createdAt)}</time></p>
              {details && <p className="mt-1 max-w-prose whitespace-pre-wrap leading-6 [overflow-wrap:anywhere]">{details}</p>}
            </li>
          ))}
        </ul>
      )}
    </MemberShell>
  );
}
