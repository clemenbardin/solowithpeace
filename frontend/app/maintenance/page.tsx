'use client';

import Link from 'next/link';
import { AuthShell } from '../../components/AuthShell';
import { PRIMARY, SECONDARY } from '../../components/ui';

export default function MaintenancePage() {
  return (
    <AuthShell title="Le site est en maintenance" subtitle="Vos données sont conservées. Réessayez dans quelques minutes.">
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => window.location.reload()} className={PRIMARY}>Réessayer</button>
        <Link href="/" className={SECONDARY}>Retour à l’accueil</Link>
      </div>
    </AuthShell>
  );
}
