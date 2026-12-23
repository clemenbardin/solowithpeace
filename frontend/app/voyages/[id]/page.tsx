'use client';

import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import { FormError } from '../../../components/AuthShell';
import { StayStrip } from '../../../components/DayStrip';
import MatchSuggestionList from '../../../components/MatchSuggestionList';
import MemberShell from '../../../components/MemberShell';
import TripForm from '../../../components/TripForm';
import { CARD, DANGER, SECONDARY } from '../../../components/ui';
import { apiFetch, errorMessage } from '../../../lib/api';
import { formatStay, type Trip } from '../../../lib/trips';
import { useMember } from '../../../lib/useMember';

const OFFLINE = 'Connexion au serveur impossible. Réessayez.';

export default function TripPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const user = useMember();
  const isMember = Boolean(user);
  const [trip, setTrip] = useState<Trip | null>(null);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!isMember) return;
    apiFetch(`/api/trips/${encodeURIComponent(id)}`)
      .then(async (res) => (res.ok ? setTrip(await res.json()) : setError(await errorMessage(res))))
      .catch(() => setError(OFFLINE));
  }, [id, isMember]);

  const remove = async () => {
    setDeleting(true);
    try {
      const res = await apiFetch(`/api/trips/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (res.ok) {
        router.push('/voyages');
        return;
      }
      setError(await errorMessage(res));
    } catch {
      setError(OFFLINE);
    }
    setDeleting(false);
  };

  if (!user) return null;

  return (
    <MemberShell user={user} title={trip ? trip.destination : error ? 'Voyage indisponible' : 'Chargement…'} intro={trip && formatStay(trip)} back={{ href: '/voyages', label: 'Mes voyages' }}>
      <FormError message={error} />
      {trip && <div className="-mt-4"><StayStrip {...trip} tone="own" /></div>}
      {trip && trip.status !== 'completed' && (
        <>
          {user.role === 'Voyageur' && <MatchSuggestionList tripId={trip.id} />}
          <details className={`${CARD} max-w-2xl`}>
            <summary className="cursor-pointer text-xl font-bold">Modifier la ville ou les dates</summary>
            <p className="mb-5 mt-2 text-sm text-muted">Les demandes en attente qui ne correspondent plus seront retirées.</p>
            <TripForm trip={trip} onSaved={() => router.push('/voyages')} />
          </details>
        </>
      )}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm font-semibold">
          {trip && !confirming && (
          <button type="button" onClick={() => setConfirming(true)} className="inline-flex min-h-11 items-center gap-2 text-danger hover:underline underline-offset-4"><Trash2 aria-hidden="true" />Supprimer ce voyage</button>
        )}
        {trip && confirming && (
          <div role="group" aria-label="Confirmer la suppression" className="flex flex-wrap items-center gap-3">
            <span>Supprimer définitivement ? Les contacts et conversations liés à ce voyage seront effacés, chez vous comme chez vos contacts.</span>
            <button type="button" autoFocus onClick={() => setConfirming(false)} className={SECONDARY}>Annuler</button>
            <button type="button" onClick={remove} disabled={deleting} className={DANGER}>Supprimer</button>
          </div>
        )}
      </div>
    </MemberShell>
  );
}
