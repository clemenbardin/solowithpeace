import Link from 'next/link';
import { cityPhoto } from '../lib/photos';
import { countdown, formatStay, type Trip } from '../lib/trips';
import Photo from './Photo';

const FRAME = 'aspect-4/3 w-full flex-col justify-end rounded-modal p-5 text-white';

function TripCard({ trip }: { trip: Trip }) {
  const isOver = trip.status === 'completed';
  const card = (
    <Photo src={cityPhoto(trip.destination)} sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw" shade="soft" className={FRAME}>
      {!isOver && <span className="absolute left-4 top-4 rounded-full bg-white px-3 py-1 text-sm font-semibold text-ink">{trip.status === 'ongoing' ? 'En cours' : countdown(trip)}</span>}
      <span className="text-2xl font-bold [overflow-wrap:anywhere]">{trip.destination}</span>
      <span className="text-sm">{formatStay(trip)}</span>
    </Photo>
  );
  return isOver ? card : <Link href={`/voyages/${trip.id}`} className="block rounded-modal">{card}</Link>;
}

export default function TripList({ trips }: { trips: Trip[] }) {
  return (
    <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {trips.map((trip) => <li key={trip.id}><TripCard trip={trip} /></li>)}
    </ul>
  );
}
