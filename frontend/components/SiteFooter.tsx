import Link from 'next/link';

const LINKS = [
  { href: '/aide', label: 'Aide' },
  { href: '/confidentialite', label: 'Confidentialité' },
  { href: '/mentions-legales', label: 'Mentions légales' },
];

export default function SiteFooter() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-2 px-4 py-6 text-sm">
        <p className="text-muted">© {new Date().getFullYear()} SoloWithPeace, projet étudiant</p>
        <nav aria-label="Informations" className="flex flex-wrap gap-x-6">
          {LINKS.map(({ href, label }) => <Link key={href} href={href} className="py-3 hover:underline underline-offset-4">{label}</Link>)}
        </nav>
      </div>
    </footer>
  );
}
