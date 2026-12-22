'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { FormError } from '../../../components/AuthShell';
import MatchSuggestionList from '../../../components/MatchSuggestionList';
import MemberShell from '../../../components/MemberShell';
import TripForm from '../../../components/TripForm';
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
    <MemberShell user={user} title={trip ? trip.destination : error ? 'Voyage indisponible' : 'Chargement…'}>
      <FormError message={error} />
      {trip && <p className="-mt-6 text-zinc-700">{formatStay(trip)}</p>}
      {trip && trip.status !== 'completed' && (
        <>
          {user.role === 'Voyageur' && <MatchSuggestionList tripId={trip.id} />}
          <details className="rounded-3xl border border-zinc-200 bg-white/80 p-6 sm:p-8">
            <summary className="cursor-pointer text-lg font-bold">Modifier la ville ou les dates</summary>
            <p className="mb-5 mt-2 text-sm text-zinc-600">Les demandes en attente qui ne correspondent plus seront retirées.</p>
            <TripForm trip={trip} onSaved={() => router.push('/voyages')} />
          </details>
        </>
      )}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm font-semibold">
        <Link href="/voyages" className="py-2 underline underline-offset-4">Retour à mes voyages</Link>
        {trip && !confirming && (
          <button type="button" onClick={() => setConfirming(true)} className="py-2 text-rose-800 underline underline-offset-4">Supprimer ce voyage</button>
        )}
        {trip && confirming && (
          <div role="group" aria-label="Confirmer la suppression" className="flex flex-wrap items-center gap-3">
            <span>Supprimer définitivement ? Les contacts et conversations liés à ce voyage seront effacés, chez vous comme chez vos contacts.</span>
            <button type="button" autoFocus onClick={() => setConfirming(false)} className="rounded-full border border-zinc-300 bg-white px-4 py-2">Annuler</button>
            <button type="button" onClick={remove} disabled={deleting} className="rounded-full bg-rose-800 px-4 py-2 text-white hover:bg-rose-900 disabled:opacity-60">Supprimer</button>
          </div>
        )}
      </div>
    </MemberShell>
  );
}
