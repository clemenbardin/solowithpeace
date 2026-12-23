import Link from 'next/link';
import { AuthShell } from '../components/AuthShell';
import { PRIMARY, SECONDARY } from '../components/ui';

export default function NotFound() {
  return (
    <AuthShell title="Cette page n’existe pas" subtitle="L’adresse est peut-être incomplète, ou la page a été retirée.">
      <div className="flex flex-wrap gap-3">
        <Link href="/dashboard" className={PRIMARY}>Mon tableau de bord</Link>
        <Link href="/aide" className={SECONDARY}>Consulter l’aide</Link>
      </div>
    </AuthShell>
  );
}
