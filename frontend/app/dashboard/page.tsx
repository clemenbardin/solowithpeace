'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { FormError } from '../../components/AuthShell';
import EmailVerificationBanner from '../../components/EmailVerificationBanner';
import MemberShell from '../../components/MemberShell';
import TripList from '../../components/TripList';
import type { AuthUser } from '../../context/AuthContext';
import { useMember } from '../../lib/useMember';
import type { Contact } from '../../lib/matches';
import type { Trip } from '../../lib/trips';
import { useApiData } from '../../lib/useApiData';

function Card({ title, action, children }: { title: string; action: { href: string; label: string }; children: ReactNode }) {
  return (
    <section className="rounded-3xl border border-zinc-200 bg-white/80 p-6 sm:p-8">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl font-bold">{title}</h2>
        <Link href={action.href} className="text-sm font-semibold underline underline-offset-4">{action.label}</Link>
      </div>
      {children}
    </section>
  );
}

function TravellerCard() {
  const { data: trips, error } = useApiData<Trip[]>('/api/trips');
  const next = trips?.filter((trip) => trip.status !== 'completed').slice(0, 3) ?? [];
  return (
    <Card title="Prochains voyages" action={{ href: '/voyages', label: trips?.length ? 'Tout gérer' : 'Ajouter un voyage' }}>
      <FormError message={error} />
      {!trips && !error && <p className="text-zinc-600">Chargement…</p>}
      {trips && (next.length
        ? <TripList trips={next} />
        : <p className="text-zinc-700">Indiquez votre prochaine ville et vos dates pour rencontrer des personnes sur place.</p>)}
    </Card>
  );
}

function LocalCard({ local }: { local: AuthUser['local'] }) {
  return (
    <Card title="Mes disponibilités" action={{ href: '/voyages', label: local ? 'Modifier' : 'Indiquer ma ville' }}>
      {local ? (
        <p className="text-zinc-700">
          <strong className="text-zinc-900">{local.city}</strong>, {local.weekdays.join(', ').toLowerCase()}.{' '}
          {local.paused ? 'Votre profil est en pause : il n’est proposé à personne.' : 'Votre profil peut être proposé aux voyageurs.'}
        </p>
      ) : (
        <p className="text-zinc-700">Indiquez votre ville et vos jours disponibles pour être proposé aux voyageurs de passage.</p>
      )}
    </Card>
  );
}

function ContactCards() {
  const { data: contacts } = useApiData<Contact[]>('/api/matchings');
  const waiting = contacts?.filter(({ status, direction }) => status === 'pending' && direction === 'received').length ?? 0;
  const unread = contacts?.filter(({ conversation }) => conversation?.unread) ?? [];
  return (
    <>
      {waiting > 0 && (
        <Card title={waiting === 1 ? 'Une demande de contact' : `${waiting} demandes de contact`} action={{ href: '/contacts', label: 'Répondre' }}>
          <p className="text-zinc-700">Quelqu’un souhaite vous rencontrer. Vous êtes libre d’accepter ou de refuser.</p>
        </Card>
      )}
      {unread.length > 0 && (
        <Card title="Nouveaux messages" action={{ href: unread.length === 1 ? `/chat/${unread[0].id}` : '/contacts', label: 'Lire' }}>
          <p className="text-zinc-700">{unread.map(({ person }) => person.firstName).join(', ')}</p>
        </Card>
      )}
    </>
  );
}

export default function DashboardPage() {
  const user = useMember();
  if (!user) return null;

  return (
    <MemberShell user={user} title={`Bonjour ${user.name.split(' ')[0]}`}>
      {!user.emailVerified && <EmailVerificationBanner email={user.email} />}
      {user.role !== 'Admin' && <ContactCards />}
      {user.role === 'Voyageur' && <TravellerCard />}
      {user.role === 'Local' && <LocalCard local={user.local} />}
      {user.role !== 'Admin' && (
        <Card title="Mes centres d’intérêt" action={{ href: '/onboarding/etape-2', label: 'Modifier' }}>
          <p className="text-zinc-700">{user.interests.join(', ')}</p>
        </Card>
      )}
      {user.role === 'Admin' && (
        <Card title="Modération" action={{ href: '/admin/moderation', label: 'Ouvrir' }}>
          <p className="text-zinc-700">Traitez les signalements des membres, sous 12 heures.</p>
        </Card>
      )}
    </MemberShell>
  );
}
