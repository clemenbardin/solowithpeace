'use client';

import { useEffect } from 'react';
import { notFound, useParams, useRouter } from 'next/navigation';
import { useAuth } from '../../../context/AuthContext';
import { AuthShell } from '../../../components/AuthShell';
import OnboardingForm, { STEPS } from '../../../components/OnboardingForm';

export default function OnboardingPage() {
  const { etape } = useParams<{ etape: string }>();
  const { user, loading } = useAuth();
  const router = useRouter();
  const step = Number(/^etape-([1-4])$/.exec(etape)?.[1]);

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
  }, [loading, user, router]);

  if (!step) notFound();
  if (!user) return <AuthShell title="Chargement…">{null}</AuthShell>;

  return (
    <AuthShell {...STEPS[step - 1]}>
      <OnboardingForm key={step} user={user} step={step} />
    </AuthShell>
  );
}
