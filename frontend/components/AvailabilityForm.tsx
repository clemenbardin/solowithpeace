'use client';

import { useState } from 'react';
import { useAuth, type AuthUser } from '../context/AuthContext';
import { WEEKDAYS } from '../lib/profile';
import { FormError, PrimaryButton } from './AuthShell';
import ChoiceGroup from './ChoiceGroup';
import CityField from './CityField';

export default function AvailabilityForm({ local }: { local: AuthUser['local'] }) {
  const { updateProfile } = useAuth();
  const [city, setCity] = useState(local?.city ?? '');
  const [weekdays, setWeekdays] = useState(local?.weekdays ?? []);
  const [visible, setVisible] = useState(!local?.paused);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaved(false);
    if (!weekdays.length) {
      setError('Choisissez au moins un jour.');
      return;
    }
    setError('');
    setSaving(true);
    const result = await updateProfile({ local: { city, weekdays, paused: !visible } });
    setSaving(false);
    if (!result.success) {
      setError(result.error || 'Une erreur est survenue');
      return;
    }
    if (result.user?.local) setCity(result.user.local.city); // nom normalisé par le serveur
    setSaved(true);
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      <FormError message={error} />
      <CityField label="Votre ville" value={city} onChange={setCity} />
      <ChoiceGroup
        legend="Vos jours habituels"
        hint="Les jours où vous pouvez en général rencontrer quelqu’un."
        name="weekdays"
        options={WEEKDAYS}
        selected={weekdays}
        onChange={(days) => setWeekdays(WEEKDAYS.filter((day) => days.includes(day)))}
      />
      <label className="flex items-start gap-3">
        <input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-zinc-900" />
        <span>
          <span className="block text-sm font-semibold">Me proposer aux voyageurs</span>
          <span className="block text-sm text-zinc-600">Décochez pour faire une pause, sans supprimer votre compte.</span>
        </span>
      </label>
      <PrimaryButton type="submit" disabled={saving}>{saving ? 'Enregistrement…' : 'Enregistrer'}</PrimaryButton>
      <p role="status" className="text-center text-sm font-semibold text-emerald-800">{saved && 'Vos disponibilités sont enregistrées.'}</p>
    </form>
  );
}
