'use client';

import Link from 'next/link';
import { Ban, EyeOff, Flag, Handshake } from 'lucide-react';
import Brand from '../components/Brand';
import DestinationGrid from '../components/DestinationGrid';
import Photo from '../components/Photo';
import SiteFooter from '../components/SiteFooter';
import { ON_PHOTO, PRIMARY } from '../components/ui';
import { useAuth } from '../context/AuthContext';

const STEPS = [
  { photo: 'carte', title: 'Indiquez votre voyage', text: 'Une ville, des dates, vos centres d’intérêt.' },
  { photo: 'pont', title: 'Découvrez qui sera là', text: 'Des voyageurs et des habitants qui aiment les mêmes choses que vous.' },
  { photo: 'cafe', title: 'Retrouvez-vous sur place', text: 'Vous discutez dès que vous êtes tous les deux d’accord.' },
];

const SAFETY = [
  { Icon: Handshake, text: 'Personne ne vous écrit sans votre accord.' },
  { Icon: EyeOff, text: 'Seuls vos jours en commun sont montrés.' },
  { Icon: Ban, text: 'Vous bloquez quelqu’un en deux clics.' },
  { Icon: Flag, text: 'Vos signalements restent confidentiels.' },
];

export default function Home() {
  const { user, loading, logout } = useAuth();
  const hrefFor = (city: string) => (user?.role === 'Voyageur' ? `/voyages?ville=${encodeURIComponent(city)}` : user ? '/dashboard' : '/register');

  return (
    <div className="min-h-dvh">
      <Photo src="/photos/amis.webp" sizes="100vw" preload shade="strong" className="min-h-[88dvh] flex-col text-white">
        <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Brand inverse />
          {!loading && (user
            ? <button type="button" onClick={logout} className={ON_PHOTO}>Déconnexion</button>
            : <Link href="/login" className={ON_PHOTO}>Se connecter</Link>)}
        </header>
        <main className="mx-auto mt-auto w-full max-w-6xl px-4 pb-12 pt-40 sm:pb-20">
          <h1 className="max-w-3xl text-4xl font-bold tracking-tight sm:text-[4rem] sm:leading-[1.05]">Voyagez en solo, vivez-le à plusieurs</h1>
          <p className="mt-4 max-w-xl text-xl leading-8">Rencontrez des voyageurs et des habitants là où vous allez, les mêmes jours que vous.</p>
          <Link href={user ? '/dashboard' : '/register'} className={`${PRIMARY} mt-8 min-h-14 px-8 text-base focus-visible:outline-white`}>{user ? 'Ouvrir mon espace' : 'Créer mon compte'}</Link>
        </main>
      </Photo>

      <section aria-labelledby="destinations" className="mx-auto max-w-6xl px-4 pt-16 lg:pt-24">
        <h2 id="destinations" className="mb-6 text-3xl font-bold tracking-tight">Où partez-vous ?</h2>
        <DestinationGrid hrefFor={hrefFor} />
      </section>

      <section aria-labelledby="fonctionnement" className="mx-auto max-w-6xl px-4 py-16 lg:py-24">
        <h2 id="fonctionnement" className="mb-8 text-3xl font-bold tracking-tight">Comment ça marche</h2>
        <ol className="grid gap-10 md:grid-cols-3 md:gap-6">
          {STEPS.map(({ photo, title, text }, index) => (
            <li key={title}>
              <Photo src={`/photos/${photo}.webp`} sizes="(min-width: 768px) 370px, 100vw" className="aspect-3/2 rounded-modal" />
              <h3 className="mt-4 text-xl font-bold">{index + 1}. {title}</h3>
              <p className="mt-1 leading-7">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="securite" className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 md:grid-cols-2 lg:gap-16 lg:pb-24">
        <Photo src="/photos/soir.webp" sizes="(min-width: 768px) 550px, 100vw" className="aspect-4/3 rounded-modal" />
        <div>
          <h2 id="securite" className="text-3xl font-bold tracking-tight">Vous gardez la main</h2>
          <ul className="mt-6 flex flex-col gap-5">
            {SAFETY.map(({ Icon, text }) => <li key={text} className="flex items-center gap-4 text-base"><Icon aria-hidden="true" className="h-6 w-6 text-primary" />{text}</li>)}
          </ul>
          <p className="mt-6 text-sm leading-6 text-muted">Nous ne vérifions pas l’identité des membres. Pour une première rencontre, choisissez un lieu public et prévenez un proche.</p>
        </div>
      </section>

      <section aria-labelledby="habitants" className="mx-auto max-w-6xl px-4 pb-16 lg:pb-24">
        <Photo src="/photos/porto.webp" sizes="(min-width: 1152px) 1120px, 100vw" shade="strong" className="min-h-96 flex-col items-start justify-end rounded-modal p-6 text-white sm:p-10">
          <h2 id="habitants" className="max-w-xl text-3xl font-bold tracking-tight">Vous restez ? Faites découvrir votre ville</h2>
          <p className="mb-6 mt-2 max-w-xl leading-7">Un café, une balade, un musée : accueillez des voyageurs de passage, bénévolement.</p>
          <Link href={user ? '/dashboard' : '/register'} className={ON_PHOTO}>{user ? 'Ouvrir mon espace' : 'Devenir habitant bénévole'}</Link>
        </Photo>
      </section>
      <SiteFooter />
    </div>
  );
}
