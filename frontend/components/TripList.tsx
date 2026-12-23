import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { countdown, formatStay, type Trip } from '../lib/trips';
import { StayStrip } from './DayStrip';

export default function TripList({ trips }: { trips: Trip[] }) {
  return (
    <ul className="divide-y divide-line border-y border-line">
      {trips.map((trip) => {
        const isOver = trip.status === 'completed';
        const content = (
          <>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-baseline justify-between gap-x-4">
                <span className="text-xl font-bold [overflow-wrap:anywhere]">{trip.destination}</span>
                {!isOver && <span className={`text-sm font-semibold ${trip.status === 'ongoing' ? 'text-success' : 'text-primary'}`}>{trip.status === 'ongoing' ? 'En cours' : countdown(trip)}</span>}
              </span>
              <span className="mt-0.5 block text-sm text-muted">{formatStay(trip)}</span>
              {!isOver && <span className="mt-3 block"><StayStrip {...trip} tone="own" /></span>}
            </span>
            {!isOver && <ChevronRight aria-hidden="true" className="text-primary" />}
          </>
        );
        return (
          <li key={trip.id}>
            {isOver
              ? <div className="py-4">{content}</div>
              : <Link href={`/voyages/${trip.id}`} className="flex items-center gap-4 py-5 hover:bg-primary-soft/50">{content}</Link>}
          </li>
        );
      })}
    </ul>
  );
}
