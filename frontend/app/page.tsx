'use client';

import Link from 'next/link';
import { Ban, EyeOff, Flag, Handshake } from 'lucide-react';
import Brand from '../components/Brand';
import OverlapCalendar from '../components/OverlapCalendar';
import SiteFooter from '../components/SiteFooter';
import { ACCENT, PRIMARY, SECONDARY } from '../components/ui';
import { useAuth } from '../context/AuthContext';

const STEPS = [
  { title: 'Décrivez-vous', text: 'Vos centres d’intérêt, vos moments préférés, la taille de groupe qui vous convient.' },
  { title: 'Indiquez où et quand', text: 'Votre ville et vos dates si vous voyagez, vos jours libres si vous êtes sur place.' },
  { title: 'Choisissez vos rencontres', text: 'Vous voyez les profils compatibles et demandez un contact. La conversation s’ouvre si l’autre accepte.' },
];

const SAFETY = [
  { Icon: Handshake, title: 'L’accord des deux', text: 'Personne ne peut vous écrire sans que vous ayez accepté.' },
  { Icon: EyeOff, title: 'Vos dates restent discrètes', text: 'Seuls vos jours en commun sont montrés, et seulement à la personne concernée.' },
  { Icon: Ban, title: 'Bloquer en deux clics', text: 'La personne ne vous voit plus et la conversation se ferme.' },
  { Icon: Flag, title: 'Signaler sans être cité', text: 'Un administrateur examine la situation. La personne ne sait pas qui l’a signalée.' },
];

export default function Home() {
  const { user, loading, logout } = useAuth();

  return (
    <div className="min-h-dvh">
      <div className="bg-primary text-white">
        <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2">
          <Brand inverse />
          <div className="flex min-h-11 items-center gap-5 text-sm font-semibold">
            {!loading && (user
              ? <button type="button" onClick={logout} className="min-h-11 hover:underline underline-offset-4 focus-visible:outline-white">Déconnexion</button>
              : <Link href="/login" className="py-3 hover:underline underline-offset-4 focus-visible:outline-white">Se connecter</Link>)}
          </div>
        </header>
        <main className="mx-auto grid max-w-6xl gap-12 px-4 pb-16 pt-10 lg:grid-cols-2 lg:items-center lg:gap-16 lg:pb-24 lg:pt-20">
          <div>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Voyagez en solo, rencontrez sur place</h1>
            <p className="mt-4 max-w-prose text-base leading-7 text-white/90 sm:text-xl sm:leading-8">
              Trouvez des voyageurs et des habitants qui partagent vos centres d’intérêt, dans la même ville et les mêmes jours que vous.
            </p>
            <Link href={user ? '/dashboard' : '/register'} className={`${ACCENT} mt-8 min-h-12 px-6 text-base`}>
              {user ? 'Ouvrir mon espace' : 'Créer mon compte'}
            </Link>
          </div>
          <OverlapCalendar />
        </main>
      </div>

      <section aria-labelledby="fonctionnement" className="mx-auto max-w-6xl px-4 py-16 lg:py-24">
        <h2 id="fonctionnement" className="text-2xl font-bold tracking-tight">Comment ça marche</h2>
        <ol className="mt-8 grid gap-8 md:grid-cols-3">
          {STEPS.map(({ title, text }, index) => (
            <li key={title} className="flex gap-4 md:flex-col">
              <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control bg-primary-soft text-xl font-bold text-primary">{index + 1}</span>
              <div>
                <h3 className="text-xl font-semibold">{title}</h3>
                <p className="mt-1 leading-7">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="securite" className="bg-mist">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 lg:grid-cols-[1fr_2fr] lg:py-24">
          <div>
            <h2 id="securite" className="text-2xl font-bold tracking-tight">Vous gardez la main</h2>
            <p className="mt-3 leading-7">Nous ne vérifions pas l’identité des membres. Pour une première rencontre, choisissez un lieu public et prévenez un proche.</p>
          </div>
          <ul className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
            {SAFETY.map(({ Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <Icon aria-hidden="true" className="mt-0.5 h-6 w-6 text-primary" />
                <div>
                  <h3 className="font-semibold">{title}</h3>
                  <p className="mt-1 leading-7">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="habitants" className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-16 md:flex-row md:items-center md:justify-between lg:py-20">
        <div className="max-w-prose">
          <h2 id="habitants" className="text-2xl font-bold tracking-tight">Vous ne partez pas ? Faites découvrir votre ville</h2>
          <p className="mt-3 leading-7">Indiquez vos jours libres : des voyageurs de passage pourront vous proposer un café, une balade ou un musée. C’est bénévole, sans hébergement ni visite payante.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {!user && <Link href="/register" className={PRIMARY}>Devenir habitant bénévole</Link>}
          <Link href="/aide" className={SECONDARY}>Lire l’aide</Link>
        </div>
      </section>
      <SiteFooter />
    </div>
  );
}
