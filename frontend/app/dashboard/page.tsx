'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { ChevronRight, CircleHelp, Flag, SlidersHorizontal, Sparkles } from 'lucide-react';
import { FormError } from '../../components/AuthShell';
import { StayStrip, WeekStrip } from '../../components/DayStrip';
import EmailVerificationBanner from '../../components/EmailVerificationBanner';
import MemberShell from '../../components/MemberShell';
import TripList from '../../components/TripList';
import { ACCENT, LINK, PRIMARY } from '../../components/ui';
import type { AuthUser } from '../../context/AuthContext';
import { useMember } from '../../lib/useMember';
import type { Contact } from '../../lib/matches';
import { countdown, formatStay, type Trip } from '../../lib/trips';
import { useApiData } from '../../lib/useApiData';

// Ce qui attend une réponse passe avant tout le reste.
function Alert({ title, action, children }: { title: string; action: { href: string; label: string }; children: ReactNode }) {
  return (
    <section className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-card border-l-4 border-accent bg-accent-soft p-5">
      <div>
        <h2 className="text-xl font-bold">{title}</h2>
        <p className="mt-0.5 leading-6">{children}</p>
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

function Panel({ children }: { children: ReactNode }) {
  return <section className="flex flex-col items-start gap-5 rounded-card bg-primary p-6 text-white sm:p-8">{children}</section>;
}

function TravellerTrips() {
  const { data: trips, error } = useApiData<Trip[]>('/api/trips');
  const [next, ...others] = trips?.filter((trip) => trip.status !== 'completed') ?? [];

  if (!trips) return error ? <FormError message={error} /> : <p className="text-muted">Chargement…</p>;
  if (!next) {
    return (
      <Panel>
        <h2 className="text-2xl font-bold">Où partez-vous ?</h2>
        <p className="max-w-prose leading-7">Indiquez votre prochaine ville et vos dates pour découvrir qui sera sur place en même temps que vous.</p>
        <Link href="/voyages" className={ACCENT}>Ajouter un voyage</Link>
      </Panel>
    );
  }
  return (
    <>
      <Panel>
        <div>
          <p className="font-semibold">{countdown(next)}</p>
          <h2 className="text-4xl font-bold tracking-tight [overflow-wrap:anywhere]">{next.destination}</h2>
          <p className="mt-2">{formatStay(next)}</p>
        </div>
        <div className="w-full"><StayStrip {...next} tone="inverse" /></div>
        <Link href={`/voyages/${next.id}`} className={ACCENT}>Voir les personnes compatibles</Link>
      </Panel>
      <section>
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-xl font-bold">{others.length ? 'Ensuite' : 'Un autre départ en vue ?'}</h2>
          <Link href="/voyages" className={`${LINK} py-2 text-sm`}>{others.length ? 'Gérer mes voyages' : 'Ajouter un voyage'}</Link>
        </div>
        {others.length > 0 && <TripList trips={others.slice(0, 2)} />}
      </section>
    </>
  );
}

function LocalPanel({ local }: { local: AuthUser['local'] }) {
  if (!local) {
    return (
      <Panel>
        <h2 className="text-2xl font-bold">Quand êtes-vous disponible ?</h2>
        <p className="max-w-prose leading-7">Indiquez votre ville et vos jours libres pour être proposé aux voyageurs de passage.</p>
        <Link href="/voyages" className={ACCENT}>Indiquer ma ville</Link>
      </Panel>
    );
  }
  return (
    <Panel>
      <div>
        <h2 className="text-4xl font-bold tracking-tight [overflow-wrap:anywhere]">{local.city}</h2>
        <p className="mt-2 leading-7">{local.paused ? 'Votre profil est en pause : il n’est proposé à personne.' : 'Votre profil peut être proposé aux voyageurs.'}</p>
      </div>
      <div className="w-full">
        <p className="sr-only">Vos jours : {local.weekdays.join(', ').toLowerCase()}</p>
        <WeekStrip weekdays={local.weekdays} />
      </div>
      <Link href="/voyages" className={ACCENT}>Modifier mes disponibilités</Link>
    </Panel>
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
          {user.role === 'Local' ? <LocalPanel local={user.local} /> : <TravellerTrips />}
          <nav aria-label="Autres pages" className="divide-y divide-line border-y border-line">
            {MEMBER_LINKS.map(({ href, label, Icon }) => (
              <Link key={href} href={href} className="flex min-h-14 items-center gap-3 font-medium hover:text-primary">
                <Icon aria-hidden="true" className="text-primary" /><span className="flex-1">{label}</span><ChevronRight aria-hidden="true" className="text-primary" />
              </Link>
            ))}
          </nav>
        </>
      )}
    </MemberShell>
  );
}
