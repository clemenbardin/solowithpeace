'use client';

import { useState } from 'react';
import { apiFetch, errorMessage } from '../lib/api';
import { localToday, type Trip, type TripInput } from '../lib/trips';
import { FormError, PrimaryButton, TextField } from './AuthShell';
import CityField from './CityField';

const EMPTY: TripInput = { destination: '', startDate: '', endDate: '' };

export default function TripForm({ trip, initialCity = '', onSaved }: { trip?: Trip; initialCity?: string; onSaved: (trip: Trip) => void }) {
  const [form, setForm] = useState<TripInput>(trip ? { destination: trip.destination, startDate: trip.startDate, endDate: trip.endDate } : { ...EMPTY, destination: initialCity });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // Un séjour en cours garde sa date d'arrivée, déjà passée.
  const today = localToday();
  const minStart = trip && trip.startDate < today ? trip.startDate : today;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const res = await apiFetch(trip ? `/api/trips/${trip.id}` : '/api/trips', { method: trip ? 'PUT' : 'POST', body: JSON.stringify(form) });
      if (!res.ok) {
        setError(await errorMessage(res));
        return;
      }
      onSaved(await res.json());
    } catch {
      setError('Connexion au serveur impossible. Réessayez.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <FormError message={error} />
      <CityField label="Ville" value={form.destination} onChange={(destination) => setForm({ ...form, destination })} />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField id="startDate" label="Arrivée" type="date" required min={minStart} value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
        <TextField id="endDate" label="Départ" type="date" required min={form.startDate || today} value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
      </div>
      <PrimaryButton type="submit" disabled={saving}>{saving ? 'Enregistrement…' : trip ? 'Enregistrer' : 'Ajouter ce voyage'}</PrimaryButton>
    </form>
  );
}
