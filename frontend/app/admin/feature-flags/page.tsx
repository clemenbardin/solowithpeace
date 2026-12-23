'use client';

import { useState } from 'react';
import { FormError } from '../../../components/AuthShell';
import MemberShell from '../../../components/MemberShell';
import { useAdmin } from '../../../lib/useAdmin';
import { useApiData } from '../../../lib/useApiData';
import { useSubmit } from '../../../lib/useSubmit';

type FeatureFlag = { key: string; name: string; description: string; enabled: boolean };

function FlagRow({ flag }: { flag: FeatureFlag }) {
  const [enabled, setEnabled] = useState(flag.enabled);
  const { error, sending, submit } = useSubmit(`/api/flags/${encodeURIComponent(flag.key)}`, 'PATCH');

  const toggle = async () => {
    if (await submit({ enabled: !enabled })) setEnabled(!enabled);
  };

  return (
    <li className="py-4">
      <div className="flex items-center justify-between gap-6">
        <div>
          <h2 className="font-semibold">{flag.name}</h2>
          <p className="mt-0.5 text-sm text-muted">{flag.description}</p>
        </div>
        <button type="button" role="switch" aria-checked={enabled} aria-label={flag.name} disabled={sending} onClick={toggle} className="group flex min-h-11 shrink-0 items-center gap-3 text-sm font-semibold disabled:opacity-60">
          <span>{enabled ? 'Activé' : 'Désactivé'}</span>
          <span className="flex h-7 w-12 rounded-full bg-muted p-1 transition-colors group-aria-checked:bg-success">
            <span className="h-5 w-5 rounded-full bg-white transition-transform group-aria-checked:translate-x-5" />
          </span>
        </button>
      </div>
      <FormError message={error} />
    </li>
  );
}

export default function FeatureFlagsPage() {
  const user = useAdmin();
  const { data: flags, error } = useApiData<FeatureFlag[]>(user ? '/api/flags' : null);

  if (!user) return null;

  return (
    <MemberShell user={user} title="Fonctionnalités" intro="Un changement s’applique tout de suite, pour tous les membres.">
      <FormError message={error} />
      {!flags && !error && <p className="text-muted">Chargement…</p>}
      <ul className="divide-y divide-line border-y border-line">{flags?.map((flag) => <FlagRow key={flag.key} flag={flag} />)}</ul>
    </MemberShell>
  );
}
