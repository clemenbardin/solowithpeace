'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth, type AuthUser, type ProfileUpdate } from '../context/AuthContext';
import { ACTIVITY_TYPES, GROUP_SIZES, INTERESTS, TIME_SLOTS } from '../lib/profile';
import ChoiceGroup from './ChoiceGroup';
import { ConsentCheckbox, FormError, PrimaryButton } from './AuthShell';
import { FIELD, SECONDARY } from './ui';

export const STEPS = [
  { title: 'Comment participez-vous ?', subtitle: 'Vous pourrez changer plus tard.' },
  { title: 'Qu’aimez-vous faire ?', subtitle: 'Vos centres d’intérêt servent à trouver des profils compatibles.' },
  { title: 'Vos rencontres idéales', subtitle: 'Choisissez ce qui vous convient, sans engagement.' },
  { title: 'Présentez-vous', subtitle: 'Quelques mots suffisent pour donner confiance.' },
];

const ROLES = [
  { value: 'Voyageur', title: 'Je voyage en solo', description: 'Je cherche des personnes à rencontrer pendant mes séjours.' },
  { value: 'Local', title: 'Je suis sur place', description: 'Je fais découvrir ma ville, bénévolement. Je ne suis ni hébergeur, ni guide rémunéré.' },
];

export default function OnboardingForm({ user, step }: { user: AuthUser; step: number }) {
  const { updateProfile } = useAuth();
  const router = useRouter();
  const [role, setRole] = useState(user.role);
  const [interests, setInterests] = useState(user.interests.filter((interest) => INTERESTS.includes(interest)));
  const [timeSlots, setTimeSlots] = useState(user.preferences.timeSlots);
  const [activityTypes, setActivityTypes] = useState(user.preferences.activityTypes);
  const [groupSize, setGroupSize] = useState(user.preferences.groupSize);
  const [bio, setBio] = useState(user.bio);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const isLast = step === STEPS.length;
  const needsConsent = isLast && !user.hasConsented;

  const changesForStep = (): ProfileUpdate | string => {
    switch (step) {
      case 1: return user.role === 'Admin' ? {} : { role };
      case 2: return interests.length ? { interests } : 'Choisissez au moins un centre d’intérêt.';
      case 3: return timeSlots.length && activityTypes.length && groupSize
        ? { preferences: { timeSlots, activityTypes, groupSize } }
        : 'Répondez aux trois questions pour continuer.';
      default:
        if (needsConsent && !consent) return 'Acceptez la politique de confidentialité pour terminer.';
        return { bio, completeOnboarding: true, ...(needsConsent && { consent: true as const }) };
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const changes = changesForStep();
    if (typeof changes === 'string') {
      setError(changes);
      return;
    }
    setError('');
    setSaving(true);
    const result = await updateProfile(changes);
    setSaving(false);
    if (!result.success) {
      setError(result.error || 'Une erreur est survenue');
      return;
    }
    router.push(isLast ? '/dashboard' : `/onboarding/etape-${step + 1}`);
  };

  return (
    <form onSubmit={handleSubmit}>
      <p className="text-sm font-semibold">Étape {step} sur {STEPS.length}</p>
      <progress value={step} max={STEPS.length} aria-label="Progression" className="mb-6 mt-2 h-1.5 w-full appearance-none overflow-hidden rounded-full bg-line [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-line [&::-webkit-progress-value]:bg-primary" />
      <FormError message={error} />

      <div className="flex flex-col gap-6">
        {step === 1 && (
          <fieldset className="flex flex-col gap-3">
            <legend className="sr-only">Votre rôle</legend>
            {ROLES.map(({ value, title, description }) => (
              <label key={value} className="flex cursor-pointer gap-3 rounded-card border border-muted bg-white p-4 hover:bg-mist has-checked:border-primary has-checked:bg-primary-soft has-checked:ring-1 has-checked:ring-primary">
                <input type="radio" name="role" value={value} checked={role === value} onChange={() => setRole(value)} className="mt-0.5 h-5 w-5 shrink-0 accent-primary" />
                <span>
                  <span className="block font-semibold">{title}</span>
                  <span className="mt-0.5 block leading-6">{description}</span>
                </span>
              </label>
            ))}
          </fieldset>
        )}

        {step === 2 && (
          <ChoiceGroup legend="Centres d’intérêt" hint="Plusieurs choix possibles." name="interests" options={INTERESTS} selected={interests} onChange={setInterests} />
        )}

        {step === 3 && (
          <>
            <ChoiceGroup legend="À quel moment ?" name="timeSlots" options={TIME_SLOTS} selected={timeSlots} onChange={setTimeSlots} />
            <ChoiceGroup legend="Pour faire quoi ?" name="activityTypes" options={ACTIVITY_TYPES} selected={activityTypes} onChange={setActivityTypes} />
            <ChoiceGroup legend="À combien ?" name="groupSize" multiple={false} options={GROUP_SIZES} selected={groupSize ? [groupSize] : []} onChange={([size]) => setGroupSize(size)} />
          </>
        )}

        {step === 4 && (
          <>
            <div>
              <label htmlFor="bio" className="text-sm font-semibold">Votre bio <span className="font-normal text-muted">(facultatif)</span></label>
              <textarea
                id="bio"
                rows={4}
                maxLength={500}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                aria-describedby="bio-hint"
                className={`${FIELD} mt-2`}
              />
              <p id="bio-hint" className="mt-1 text-sm text-muted">{bio.length}/500. Les membres compatibles peuvent la lire : n’y mettez ni adresse, ni téléphone.</p>
            </div>
            {needsConsent && <ConsentCheckbox checked={consent} onChange={setConsent} />}
          </>
        )}
      </div>

      <div className="mt-8 flex items-center gap-4">
        {step > 1 && (
          <Link href={`/onboarding/etape-${step - 1}`} className={`${SECONDARY} shrink-0`}>Retour</Link>
        )}
        <PrimaryButton type="submit" disabled={saving}>{saving ? 'Enregistrement…' : isLast ? 'Terminer' : 'Continuer'}</PrimaryButton>
      </div>
    </form>
  );
}
