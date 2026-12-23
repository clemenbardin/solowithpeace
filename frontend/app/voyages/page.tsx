'use client';

import { useRouter } from 'next/navigation';
import { FormError } from '../../components/AuthShell';
import AvailabilityForm from '../../components/AvailabilityForm';
import MemberShell from '../../components/MemberShell';
import TripForm from '../../components/TripForm';
import TripList from '../../components/TripList';
import { CARD } from '../../components/ui';
import { useMember } from '../../lib/useMember';
import type { Trip } from '../../lib/trips';
import { useApiData } from '../../lib/useApiData';

export default function TripsPage() {
  const user = useMember();
  const isTraveller = user?.role === 'Voyageur';
  const { data: trips, error } = useApiData<Trip[]>(isTraveller ? '/api/trips' : null);
  const router = useRouter();

  if (!user) return null;

  if (user.role === 'Local') {
    return (
      <MemberShell user={user} title="Mes disponibilités">
        <section className="max-w-2xl"><AvailabilityForm local={user.local} /></section>
      </MemberShell>
    );
  }

  if (!isTraveller) {
    return <MemberShell user={user} title="Mes voyages"><p>Un compte administrateur ne déclare pas de voyage.</p></MemberShell>;
  }

  const current = trips?.filter((trip) => trip.status !== 'completed') ?? [];
  const past = trips?.filter((trip) => trip.status === 'completed') ?? [];

  return (
    <MemberShell user={user} title="Mes voyages">
      <FormError message={error} />
      {!trips && !error && <p className="text-muted">Chargement…</p>}
      {trips && (
        current.length
          ? <section aria-label="Voyages à venir"><TripList trips={current} /></section>
          : <p>Aucun voyage à venir. Ajoutez votre prochaine destination ci-dessous.</p>
      )}
      <section className={`${CARD} max-w-2xl`}>
        <h2 className="mb-5 text-xl font-bold">Ajouter un voyage</h2>
        <TripForm onSaved={(trip) => router.push(`/voyages/${trip.id}`)} />
      </section>
      {past.length > 0 && (
        <section>
          <h2 className="text-xl font-bold">Voyages terminés</h2>
          <p className="mb-4 mt-1 text-sm text-muted">Ils sont supprimés automatiquement 30 jours après votre départ.</p>
          <TripList trips={past} />
        </section>
      )}
    </MemberShell>
  );
}
