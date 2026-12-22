'use client';

import { useRouter } from 'next/navigation';
import { FormError } from '../../components/AuthShell';
import AvailabilityForm from '../../components/AvailabilityForm';
import MemberShell from '../../components/MemberShell';
import TripForm from '../../components/TripForm';
import TripList from '../../components/TripList';
import { useMember } from '../../lib/useMember';
import type { Trip } from '../../lib/trips';
import { useApiData } from '../../lib/useApiData';

const CARD = 'rounded-3xl border border-zinc-200 bg-white/80 p-6 sm:p-8';

export default function TripsPage() {
  const user = useMember();
  const isTraveller = user?.role === 'Voyageur';
  const { data: trips, error } = useApiData<Trip[]>(isTraveller ? '/api/trips' : null);
  const router = useRouter();

  if (!user) return null;

  if (user.role === 'Local') {
    return (
      <MemberShell user={user} title="Mes disponibilités">
        <section className={CARD}><AvailabilityForm local={user.local} /></section>
      </MemberShell>
    );
  }

  if (!isTraveller) {
    return <MemberShell user={user} title="Mes voyages"><p className="text-zinc-700">Un compte administrateur ne déclare pas de voyage.</p></MemberShell>;
  }

  const current = trips?.filter((trip) => trip.status !== 'completed') ?? [];
  const past = trips?.filter((trip) => trip.status === 'completed') ?? [];

  return (
    <MemberShell user={user} title="Mes voyages">
      <FormError message={error} />
      {!trips && !error && <p className="text-zinc-600">Chargement…</p>}
      {trips && (
        current.length
          ? <section aria-label="Voyages à venir"><TripList trips={current} /></section>
          : <p className="text-zinc-700">Aucun voyage à venir. Ajoutez votre prochaine destination ci-dessous.</p>
      )}
      <section className={CARD}>
        <h2 className="mb-5 text-xl font-bold">Ajouter un voyage</h2>
        <TripForm onSaved={(trip) => router.push(`/voyages/${trip.id}`)} />
      </section>
      {past.length > 0 && (
        <section>
          <h2 className="text-xl font-bold">Voyages terminés</h2>
          <p className="mb-4 mt-1 text-sm text-zinc-600">Ils sont supprimés automatiquement 30 jours après votre départ.</p>
          <TripList trips={past} />
        </section>
      )}
    </MemberShell>
  );
}
