'use client';

import { useState } from 'react';
import Link from 'next/link';
import { apiFetch, errorMessage } from '../lib/api';
import type { Match } from '../lib/matches';
import { useApiData } from '../lib/useApiData';
import { FormError } from './AuthShell';
import { WeekStrip } from './DayStrip';
import ProfileCard from './ProfileCard';
import { LINK, PRIMARY } from './ui';

const FILTERS = [
  { value: 'all', label: 'Tous' },
  { value: 'Voyageur', label: 'Voyageurs' },
  { value: 'Local', label: 'Habitants' },
];

const availability = (match: Match) =>
  match.weekdays ? `Disponible : ${match.weekdays.join(', ').toLowerCase()}` : 'Sur place pendant votre séjour';

function ContactAction({ match, tripId, onChange }: { match: Match; tripId: string; onChange: () => Promise<void> }) {
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  if (match.contact) {
    const { status, direction } = match.contact;
    const label = status === 'accepted' ? 'Contact accepté' : direction === 'sent' ? 'Demande envoyée' : 'Vous a envoyé une demande';
    return (
      <p className="font-semibold">
        {label}. <Link href="/contacts" className={LINK}>Voir mes contacts</Link>
      </p>
    );
  }

  const ask = async () => {
    setError('');
    setSending(true);
    try {
      const res = await apiFetch('/api/matchings', { method: 'POST', body: JSON.stringify({ tripId, userId: match.person.id }) });
      if (res.ok) await onChange();
      else setError(await errorMessage(res));
    } catch {
      setError('Connexion au serveur impossible. Réessayez.');
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <FormError message={error} />
      <button
        type="button"
        onClick={ask}
        disabled={sending}
        aria-label={`Demander un contact à ${match.person.firstName}`}
        className={PRIMARY}
      >
        {sending ? 'Envoi…' : 'Demander un contact'}
      </button>
    </>
  );
}

export default function MatchSuggestionList({ tripId }: { tripId: string }) {
  const { data: matches, error, reload } = useApiData<Match[]>(`/api/trips/${encodeURIComponent(tripId)}/matches`);
  const [filter, setFilter] = useState('all');

  const hasBothTypes = new Set(matches?.map(({ person }) => person.role)).size > 1;
  const visible = matches?.filter(({ person }) => !hasBothTypes || filter === 'all' || person.role === filter) ?? [];

  return (
    <section aria-labelledby="suggestions">
      <h2 id="suggestions" className="text-2xl font-bold tracking-tight">Personnes compatibles</h2>
      <p className="mt-2 max-w-prose leading-7">Personne n’est contacté sans une demande de votre part, et chacun est libre de refuser. Votre demande indique vos jours en commun.</p>
      <div className="mt-5 flex flex-col gap-4">
        <FormError message={error} />
        {!matches && !error && <p className="text-muted">Recherche en cours…</p>}
        {matches?.length === 0 && (
          <p className="max-w-prose leading-7">
            Personne pour l’instant. De nouveaux profils peuvent apparaître d’ici votre départ : revenez voir, ou <Link href="/onboarding/etape-2" className={LINK}>ajoutez des centres d’intérêt</Link>.
          </p>
        )}
        {hasBothTypes && (
          <div role="group" aria-label="Filtrer les profils" className="flex flex-wrap gap-2">
            {FILTERS.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                aria-pressed={filter === value}
                onClick={() => setFilter(value)}
                className="min-h-11 rounded-control border border-muted bg-white px-4 text-sm font-medium hover:bg-primary-soft aria-pressed:border-ink aria-pressed:bg-accent"
              >
                {label}
              </button>
            ))}
          </div>
        )}
        {visible.map((match) => (
          <ProfileCard key={match.person.id} person={match.person} score={match.score} when={availability(match)} strip={match.weekdays && <WeekStrip weekdays={match.weekdays} />} sharedInterests={match.sharedInterests} onBlocked={reload}>
            <ContactAction match={match} tripId={tripId} onChange={reload} />
          </ProfileCard>
        ))}
      </div>
    </section>
  );
}
