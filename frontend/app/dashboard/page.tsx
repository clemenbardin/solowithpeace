'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { Bell, ChevronRight, CircleHelp, Flag, SlidersHorizontal, Sparkles } from 'lucide-react';
import { FormError } from '../../components/AuthShell';
import Avatar from '../../components/Avatar';
import DestinationGrid from '../../components/DestinationGrid';
import EmailVerificationBanner from '../../components/EmailVerificationBanner';
import MemberShell from '../../components/MemberShell';
import Photo from '../../components/Photo';
import TripList from '../../components/TripList';
import { LINK, ON_PHOTO, PRIMARY } from '../../components/ui';
import type { AuthUser } from '../../context/AuthContext';
import { useMember } from '../../lib/useMember';
import type { Contact, Match } from '../../lib/matches';
import { cityPhoto } from '../../lib/photos';
import { countdown, formatStay, type Trip } from '../../lib/trips';
import { useApiData } from '../../lib/useApiData';

// Ce qui attend une réponse passe avant tout le reste.
function Alert({ title, action, children }: { title: string; action: { href: string; label: string }; children: ReactNode }) {
  return (
    <section className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-modal border border-line p-5">
      <span aria-hidden="true" className="relative flex h-12 w-12 items-center justify-center rounded-full bg-mist"><Bell /><span className="absolute right-0 top-0 h-3.5 w-3.5 rounded-full border-2 border-white bg-accent" /></span>
      <div className="min-w-0 flex-1">
        <h2 className="text-base font-bold">{title}</h2>
        <p className="leading-6">{children}</p>
      </div>
      <Link href={action.href} className={PRIMARY}>{action.label}</Link>
    </section>
  );
}

function ContactAlerts() {
  const { data: contacts } = useApiData<Contact[]>('/api/matchings');
  const waiting = contacts?.filter(({ status, direction }) => status === 'pending' && direction === 'received').length ?? 0;
  const unread = contacts?.filter(({ conversation }) => conversation?.unread) ?? [];
  return (
    <>
      {waiting > 0 && (
        <Alert title={waiting === 1 ? 'Une demande de contact' : `${waiting} demandes de contact`} action={{ href: '/contacts', label: 'Répondre' }}>
          Vous êtes libre d’accepter ou de refuser.
        </Alert>
      )}
      {unread.length > 0 && (
        <Alert title="Nouveaux messages" action={{ href: unread.length === 1 ? `/chat/${unread[0].id}` : '/contacts', label: 'Lire' }}>
          {unread.map(({ person }) => person.firstName).join(', ')}
        </Alert>
      )}
    </>
  );
}

function CityHero({ city, children }: { city: string; children: ReactNode }) {
  return (
    <section>
      <Photo src={cityPhoto(city)} sizes="(min-width: 1152px) 1120px, 100vw" preload shade="strong" className="min-h-96 flex-col items-start justify-end gap-1 rounded-modal p-6 text-white sm:p-8">{children}</Photo>
    </section>
  );
}

function PeoplePreview({ trip }: { trip: Trip }) {
  const { data: matches } = useApiData<Match[]>(`/api/trips/${encodeURIComponent(trip.id)}/matches`);
  if (!matches?.length) return null;
  return (
    <section aria-labelledby="personnes">
      <h2 id="personnes" className="mb-4 text-2xl font-bold tracking-tight">Vous pourriez les croiser</h2>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {matches.slice(0, 4).map(({ person, score, sharedInterests }) => (
          <li key={person.id} className="relative flex items-center gap-4 rounded-modal border border-line p-4 hover:bg-mist/60 sm:flex-col sm:py-6 sm:text-center">
            <Avatar person={person} size="h-16 w-16 text-xl sm:h-20 sm:w-20 sm:text-2xl" />
            <div className="min-w-0">
              <Link href={`/voyages/${trip.id}`} className="font-bold after:absolute after:inset-0 after:rounded-modal">{person.firstName}</Link>
              <p className="text-sm font-semibold text-success">{score} % compatible</p>
              {sharedInterests.length > 0 && <p className="mt-1 text-sm">{sharedInterests.slice(0, 2).join(', ')}</p>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function TravellerTrips() {
  const { data: trips, error } = useApiData<Trip[]>('/api/trips');
  const [next, ...others] = trips?.filter((trip) => trip.status !== 'completed') ?? [];

  if (!trips) return error ? <FormError message={error} /> : <p className="text-muted">Chargement…</p>;
  if (!next) {
    return (
      <section aria-labelledby="partir">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 id="partir" className="text-2xl font-bold tracking-tight">Où partez-vous ?</h2>
          <Link href="/voyages" className={PRIMARY}>Ajouter un voyage</Link>
        </div>
        <DestinationGrid hrefFor={(city) => `/voyages?ville=${encodeURIComponent(city)}`} />
      </section>
    );
  }
  return (
    <>
      <CityHero city={next.destination}>
        <p className="font-semibold">{countdown(next)}</p>
        <h2 className="text-4xl font-bold tracking-tight [overflow-wrap:anywhere] sm:text-[3.5rem] sm:leading-tight">{next.destination}</h2>
        <p>{formatStay(next)}</p>
        <Link href={`/voyages/${next.id}`} className={`${ON_PHOTO} mt-4`}>Voir mon voyage</Link>
      </CityHero>
      <PeoplePreview trip={next} />
      <section aria-labelledby="ensuite">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="ensuite" className="text-2xl font-bold tracking-tight">{others.length ? 'Ensuite' : 'Et après ?'}</h2>
          <Link href="/voyages" className={`${LINK} py-2 text-sm`}>{others.length ? 'Gérer mes voyages' : 'Ajouter un voyage'}</Link>
        </div>
        {others.length > 0 ? <TripList trips={others.slice(0, 3)} /> : <DestinationGrid hrefFor={(city) => `/voyages?ville=${encodeURIComponent(city)}`} />}
      </section>
    </>
  );
}

function LocalHero({ local }: { local: AuthUser['local'] }) {
  if (!local) {
    return (
      <CityHero city="Porto">
        <h2 className="text-3xl font-bold tracking-tight">Faites découvrir votre ville</h2>
        <p className="max-w-xl leading-7">Indiquez votre ville et vos jours libres pour être proposé aux voyageurs de passage.</p>
        <Link href="/voyages" className={`${ON_PHOTO} mt-4`}>Indiquer ma ville</Link>
      </CityHero>
    );
  }
  return (
    <CityHero city={local.city}>
      <h2 className="text-4xl font-bold tracking-tight [overflow-wrap:anywhere] sm:text-[3.5rem] sm:leading-tight">{local.city}</h2>
      <p>Disponible : {local.weekdays.join(', ').toLowerCase()}</p>
      <p>{local.paused ? 'Votre profil est en pause : il n’est proposé à personne.' : 'Votre profil peut être proposé aux voyageurs.'}</p>
      <Link href="/voyages" className={`${ON_PHOTO} mt-4`}>Modifier mes disponibilités</Link>
    </CityHero>
  );
}

const MEMBER_LINKS = [
  { href: '/onboarding/etape-2', label: 'Mes centres d’intérêt', Icon: Sparkles },
  { href: '/signalements', label: 'Mes signalements', Icon: Flag },
  { href: '/aide', label: 'Aide', Icon: CircleHelp },
];

export default function DashboardPage() {
  const user = useMember();
  if (!user) return null;

  return (
    <MemberShell user={user} title={`Bonjour ${user.name.split(' ')[0]}`}>
      {!user.emailVerified && <EmailVerificationBanner email={user.email} />}
      {user.role === 'Admin' ? (
        <>
          <Alert title="Modération" action={{ href: '/admin/moderation', label: 'Ouvrir' }}>Traitez les signalements des membres, sous 12 heures.</Alert>
          <Link href="/admin/feature-flags" className={`${LINK} inline-flex min-h-11 items-center gap-2 self-start`}><SlidersHorizontal aria-hidden="true" />Activer ou désactiver une fonctionnalité</Link>
        </>
      ) : (
        <>
          <ContactAlerts />
          {user.role === 'Local' ? <LocalHero local={user.local} /> : <TravellerTrips />}
          <nav aria-label="Autres pages" className="grid gap-x-6 sm:grid-cols-3">
            {MEMBER_LINKS.map(({ href, label, Icon }) => (
              <Link key={href} href={href} className="flex min-h-14 items-center gap-3 border-t border-line font-medium hover:text-primary">
                <Icon aria-hidden="true" /><span className="flex-1">{label}</span><ChevronRight aria-hidden="true" />
              </Link>
            ))}
          </nav>
        </>
      )}
    </MemberShell>
  );
}
