'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '../context/AuthContext';

const STEPS = [
  { title: 'Décrivez-vous', text: 'Vos centres d’intérêt, vos horaires, la taille de groupe qui vous convient.' },
  { title: 'Indiquez où et quand', text: 'Votre ville et vos dates si vous voyagez, vos jours libres si vous êtes sur place.' },
  { title: 'Choisissez vos rencontres', text: 'Vous voyez les profils compatibles. Rien ne s’ouvre tant que les deux personnes ne sont pas d’accord.' },
];

export default function Home() {
  const { user, logout, loading } = useAuth();
  const router = useRouter();

  const handleLogout = async () => {
    await logout();
    router.push('/');
  };

  return (
    <div className="min-h-screen bg-[#F6F1E6] text-zinc-900 font-sans">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-zinc-200 bg-[#F6F1E6]/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-zinc-900 text-white text-xs font-black select-none">
              SW
            </div>
            <div className="leading-tight">
              <p className="text-sm font-semibold tracking-tight">SoloWithPeace</p>
              <p className="text-xs text-zinc-600">Explorez le Monde en Solo</p>
            </div>
          </div>

          <nav className="hidden items-center gap-6 text-sm font-medium sm:flex">
            <a className="hover:text-zinc-700 transition-colors" href="#fonctionnement">Fonctionnement</a>
          </nav>

          {user?.role === 'Admin' && (
            <Link
              href="/admin/feature-flags"
              className="hidden sm:inline-flex items-center gap-2 rounded-full border border-emerald-500 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-100 transition-colors"
            >
              Administration
            </Link>
          )}

          {!loading && (
            <div className="flex items-center gap-2">
              {user ? (
                <>
                  <Link
                    href="/dashboard"
                    className="hidden sm:inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white/70 px-4 py-2 text-sm font-semibold hover:bg-white transition-colors"
                  >
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-zinc-900 text-white text-xs font-bold">
                      {user.avatar_initials || user.name?.[0]?.toUpperCase() || '?'}
                    </span>
                    {user.name?.split(' ')[0]}
                  </Link>
                  <button
                    onClick={handleLogout}
                    className="inline-flex items-center justify-center rounded-full border border-zinc-200 bg-white/70 px-4 py-2 text-sm font-semibold hover:bg-white transition-colors"
                  >
                    Déconnexion
                  </button>
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    className="inline-flex items-center justify-center rounded-full border border-zinc-200 bg-white/70 px-4 py-2 text-sm font-semibold hover:bg-white transition-colors"
                  >
                    Se connecter
                  </Link>
                  <Link
                    href="/register"
                    className="hidden sm:inline-flex items-center justify-center rounded-full bg-zinc-900 px-4 py-2 text-sm font-bold text-white hover:bg-zinc-800 transition-colors"
                  >
                    S&apos;inscrire
                  </Link>
                </>
              )}
            </div>
          )}
        </div>
      </header>

      <main className="flex flex-col gap-10 pb-16">
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-4 pt-6">
          <div className="relative overflow-hidden rounded-3xl border border-zinc-200 bg-linear-to-br from-amber-500/15 via-sky-500/10 to-emerald-500/15 shadow-sm">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(255,255,255,.75),transparent_45%),radial-gradient(circle_at_80%_30%,rgba(255,255,255,.45),transparent_50%)]" />
            <div className="relative grid gap-8 p-6 sm:p-10 lg:grid-cols-2 lg:items-center">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-white/60 bg-white/60 px-4 py-2 text-sm font-semibold shadow-sm">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  Plateforme de voyages solos
                </div>
                <h1 className="mt-5 text-3xl font-extrabold leading-[1.08] tracking-tight sm:text-4xl lg:text-5xl">
                  Explorez le Monde en Solo,
                  <br />
                  Connectez-vous aux Autres
                </h1>
                <p className="mt-4 max-w-prose text-base leading-relaxed text-zinc-700 sm:text-lg">
                  Rencontrez des voyageurs et des habitants qui partagent vos centres d&apos;intérêt, pendant vos séjours.
                </p>
                <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
                  {user ? (
                    <Link
                      href="/dashboard"
                      className="inline-flex h-12 items-center justify-center rounded-full bg-zinc-900 px-6 text-sm font-bold text-white hover:bg-zinc-800 transition-colors"
                    >
                      Mon espace voyageur
                    </Link>
                  ) : (
                    <Link
                      href="/register"
                      className="inline-flex h-12 items-center justify-center rounded-full bg-zinc-900 px-6 text-sm font-bold text-white hover:bg-zinc-800 transition-colors"
                    >
                      Rejoindre la communauté
                    </Link>
                  )}
                  <a
                    className="inline-flex h-12 items-center justify-center rounded-full border border-zinc-200 bg-white/70 px-6 text-sm font-bold text-zinc-900 hover:bg-white transition-colors"
                    href="#fonctionnement"
                  >
                    Comment ça marche
                  </a>
                </div>
              </div>

              <div className="relative">
                <div className="aspect-4/3 overflow-hidden rounded-2xl border border-white/60 bg-linear-to-br from-amber-600/25 via-sky-500/20 to-emerald-500/25 shadow-sm">
                  <div className="h-full w-full bg-[radial-gradient(circle_at_30%_30%,rgba(255,255,255,.55),transparent_50%),linear-gradient(135deg,rgba(255,255,255,.18),transparent_60%)] flex items-center justify-center">
                    <div className="text-center select-none">
                      <div className="text-5xl font-black text-zinc-900/10">SWP</div>
                    </div>
                  </div>
                </div>
                <div className="pointer-events-none absolute -bottom-3 left-6 right-6 hidden sm:block">
                  <div className="rounded-2xl bg-white/70 px-4 py-3 text-sm shadow-sm backdrop-blur">
                    Rencontres & moments partagés
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Fonctionnement */}
        <section id="fonctionnement" className="mx-auto w-full max-w-6xl px-4">
          <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Comment ça marche</h2>
          <ol className="mt-6 grid gap-6 md:grid-cols-3">
            {STEPS.map(({ title, text }, index) => (
              <li key={title} className="border-t-2 border-zinc-900 pt-4">
                <h3 className="font-extrabold">{index + 1}. {title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-700">{text}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* CTA inscription */}
        {!user && !loading && (
          <section className="mx-auto w-full max-w-6xl px-4">
            <div className="rounded-3xl border border-zinc-200 bg-linear-to-br from-zinc-900 to-zinc-800 px-8 py-10 text-white shadow-sm text-center">
              <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Prêt(e) à voyager autrement ?</h2>
              <p className="mt-3 text-zinc-400 max-w-md mx-auto">Créez votre profil en quelques minutes et ajoutez votre prochain voyage.</p>
              <div className="mt-7 flex flex-col sm:flex-row gap-3 justify-center">
                <Link href="/register" className="inline-flex h-12 items-center justify-center rounded-full bg-white text-zinc-900 px-8 text-sm font-bold hover:bg-zinc-100 transition-colors">
                  Créer mon compte gratuit
                </Link>
                <Link href="/login" className="inline-flex h-12 items-center justify-center rounded-full border border-white/20 bg-white/10 px-8 text-sm font-semibold hover:bg-white/20 transition-colors">
                  Se connecter
                </Link>
              </div>
            </div>
          </section>
        )}
      </main>

      <footer className="border-t border-zinc-200 bg-[#F6F1E6] py-6">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-900 text-white text-xs font-black">SW</div>
            <p className="text-sm font-semibold">SoloWithPeace</p>
          </div>
          <nav aria-label="Informations légales" className="flex flex-wrap gap-x-5 text-sm">
            <Link href="/mentions-legales" className="py-2 underline underline-offset-4">Mentions légales</Link>
            <Link href="/confidentialite" className="py-2 underline underline-offset-4">Confidentialité</Link>
          </nav>
          <p className="text-xs text-zinc-600">
            © {new Date().getFullYear()} • Explorez le Monde en Solo.
          </p>
        </div>
      </footer>
    </div>
  );
}
