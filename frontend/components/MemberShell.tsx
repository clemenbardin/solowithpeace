'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth, type AuthUser } from '../context/AuthContext';

const linksFor = (role: string) => [
  { href: '/dashboard', label: 'Accueil' },
  ...(role === 'Admin'
    ? [{ href: '/admin', label: 'Administration' }, { href: '/admin/moderation', label: 'Modération' }]
    : [{ href: '/voyages', label: role === 'Local' ? 'Disponibilités' : 'Voyages' }, { href: '/contacts', label: 'Contacts' }]),
  { href: '/onboarding/etape-1', label: 'Profil' },
  { href: '/parametres', label: 'Paramètres' },
];

export default function MemberShell({ user, title, children }: { user: AuthUser; title: string; children: ReactNode }) {
  const { logout } = useAuth();
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-[#F6F1E6] text-zinc-900 font-sans">
      <header className="border-b border-zinc-200">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3">
          <Link href="/" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
            <span aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-full bg-zinc-900 text-white text-xs font-black">SW</span>
            <span className="text-sm font-semibold tracking-tight">SoloWithPeace</span>
          </Link>
          <button type="button" onClick={logout} className="px-2 py-2 text-sm font-semibold hover:underline underline-offset-4 sm:order-last">Déconnexion</button>
          <nav aria-label="Espace membre" className="flex w-full gap-1 overflow-x-auto sm:w-auto">
            {linksFor(user.role).map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                aria-current={pathname === href ? 'page' : undefined}
                className="shrink-0 rounded-full px-2.5 py-2 text-sm sm:px-3 font-semibold transition-colors hover:bg-white aria-[current=page]:bg-zinc-900 aria-[current=page]:text-white"
              >
                {label}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto flex max-w-4xl flex-col gap-8 px-4 py-8 sm:py-12">
        <h1 className="text-3xl font-extrabold tracking-tight">{title}</h1>
        {children}
      </main>
    </div>
  );
}
