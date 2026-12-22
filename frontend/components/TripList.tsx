import Link from 'next/link';
import { formatStay, type Trip } from '../lib/trips';

export default function TripList({ trips }: { trips: Trip[] }) {
  return (
    <ul className="divide-y divide-zinc-200 rounded-2xl border border-zinc-200 bg-white/80">
      {trips.map((trip) => {
        const content = (
          <>
            <span className="min-w-0">
              <span className="block truncate font-bold">{trip.destination}</span>
              <span className="mt-0.5 block text-sm text-zinc-600">{formatStay(trip)}</span>
            </span>
            {trip.status === 'ongoing' && <span className="shrink-0 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-900">En cours</span>}
          </>
        );
        const layout = 'flex items-center justify-between gap-4 px-5 py-4';
        return (
          <li key={trip.id}>
            {trip.status === 'completed'
              ? <div className={layout}>{content}</div>
              : <Link href={`/voyages/${trip.id}`} className={`${layout} hover:bg-white`}>{content}</Link>}
          </li>
        );
      })}
    </ul>
  );
}
