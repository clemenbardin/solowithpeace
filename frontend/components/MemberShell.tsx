'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowLeft, CalendarDays, House, LogOut, MapPinned, MessagesSquare, Settings, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { useAuth, type AuthUser } from '../context/AuthContext';
import { cityPhoto } from '../lib/photos';
import Brand from './Brand';
import Photo from './Photo';

const linksFor = (role: string) => [
  { href: '/dashboard', label: 'Accueil', Icon: House },
  ...(role === 'Admin'
    ? [{ href: '/admin/moderation', label: 'Modération', Icon: ShieldCheck }, { href: '/admin/feature-flags', label: 'Fonctions', Icon: SlidersHorizontal }]
    : [
      role === 'Local' ? { href: '/voyages', label: 'Disponibilités', Icon: CalendarDays } : { href: '/voyages', label: 'Voyages', Icon: MapPinned },
      { href: '/contacts', label: 'Contacts', Icon: MessagesSquare },
    ]),
  { href: '/parametres', label: 'Paramètres', Icon: Settings },
];

type Props = {
  user: AuthUser;
  title: string;
  intro?: ReactNode;
  city?: string; // photo de la ville derrière le titre
  lead?: ReactNode; // avatar à côté du titre
  back?: { href: string; label: string };
  children: ReactNode;
};

export default function MemberShell({ user, title, intro, city, lead, back, children }: Props) {
  const { logout } = useAuth();
  const pathname = usePathname();
  const inChat = pathname.startsWith('/chat/');
  const section = inChat ? '/contacts' : pathname === '/signalements' ? '/parametres' : pathname;
  const isCurrent = (href: string) => section === href || section.startsWith(`${href}/`);

  return (
    <div className="min-h-dvh">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-4 py-2">
          <Brand />
          {/* Une seule navigation : barre d'onglets en bas sur mobile, dans l'en-tête ensuite. La conversation garde toute la hauteur. */}
          <nav
            aria-label="Espace membre"
            className={`fixed inset-x-0 bottom-0 z-20 flex border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:static md:ml-auto md:gap-1 md:border-0 md:pb-0 ${inChat ? 'max-md:hidden' : ''}`}
          >
            {linksFor(user.role).map(({ href, label, Icon }) => (
              <Link
                key={href}
                href={href}
                aria-current={isCurrent(href) ? 'page' : undefined}
                className="flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 border-t-2 border-transparent text-xs font-medium text-ink hover:text-primary aria-[current=page]:border-accent aria-[current=page]:font-semibold aria-[current=page]:text-primary md:min-h-11 md:flex-row md:gap-2 md:border-t-0 md:border-b-2 md:px-3 md:text-sm"
              >
                <Icon aria-hidden="true" />
                {label}
              </Link>
            ))}
          </nav>
          <button type="button" onClick={logout} className="inline-flex min-h-11 items-center gap-2 text-sm font-medium hover:text-primary">
            <LogOut aria-hidden="true" />Déconnexion
          </button>
        </div>
      </header>
      <main className={`mx-auto flex flex-col gap-8 px-4 pt-6 sm:pt-10 ${inChat ? 'max-w-3xl pb-0' : 'max-w-6xl pb-28 md:pb-16'}`}>
        <div>
          {back && (
            <Link href={back.href} className="mb-2 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary hover:underline underline-offset-4">
              <ArrowLeft aria-hidden="true" />{back.label}
            </Link>
          )}
          {city ? (
            <Photo src={cityPhoto(city)} sizes="(min-width: 1152px) 1120px, 100vw" preload shade="strong" className="min-h-64 flex-col justify-end rounded-modal p-6 text-white sm:min-h-80 sm:p-8">
              <h1 className="text-4xl font-bold tracking-tight [overflow-wrap:anywhere] sm:text-[3.5rem] sm:leading-tight">{title}</h1>
              {intro && <div className="mt-1">{intro}</div>}
            </Photo>
          ) : (
            <div className="flex items-center gap-4">
              {lead}
              <div>
                <h1 className="text-3xl font-bold tracking-tight [overflow-wrap:anywhere]">{title}</h1>
                {intro && <div className="mt-1 max-w-prose leading-6">{intro}</div>}
              </div>
            </div>
          )}
        </div>
        {children}
      </main>
    </div>
  );
}
