import type { ReactNode } from 'react';
import { CalendarDays, House, Luggage } from 'lucide-react';
import type { Person } from '../lib/matches';
import { cityPhoto } from '../lib/photos';
import Avatar from './Avatar';
import Photo from './Photo';
import SafetyActions from './SafetyActions';

type Props = {
  person: Person;
  score: number;
  when: string;
  city?: string; // photo en tête de carte, quand la page mélange plusieurs villes
  sharedInterests?: string[];
  matchingId?: string;
  onBlocked: () => void;
  children?: ReactNode;
};

export default function ProfileCard({ person, score, when, city, sharedInterests, matchingId, onBlocked, children }: Props) {
  const interests = sharedInterests ?? person.interests;
  const isLocal = person.role === 'Local';
  const RoleIcon = isLocal ? House : Luggage;
  return (
    <article aria-label={person.firstName} className="flex flex-col overflow-hidden rounded-modal border border-line bg-white">
      {city && <Photo src={cityPhoto(city)} sizes="(min-width: 768px) 540px, 100vw" className="h-28 w-full" />}
      <div className="flex flex-1 flex-col gap-4 p-5 sm:p-6">
        <div className={`flex gap-4 ${city ? 'relative -mt-14 flex-col items-start gap-2 sm:-mt-16' : 'items-center'}`}>
          <Avatar person={person} />
          <div className="min-w-0">
            <h3 className="text-xl font-bold [overflow-wrap:anywhere]">{person.firstName}</h3>
            <p className="flex items-center gap-1.5 text-sm text-muted"><RoleIcon aria-hidden="true" className="h-4 w-4" />{isLocal ? 'Habite sur place, bénévole' : 'En voyage'}</p>
            <p className="mt-1 text-sm font-semibold text-success">{score} % compatible</p>
          </div>
        </div>
        {person.bio && <p className="whitespace-pre-line leading-6 [overflow-wrap:anywhere]">{person.bio}</p>}
        <p className="flex items-start gap-2 text-sm font-medium"><CalendarDays aria-hidden="true" /><span>{when}</span></p>
        {interests.length > 0 && (
          <div>
            <p className="mb-2 text-sm font-semibold">{sharedInterests ? 'En commun' : 'Aime'}</p>
            <ul className="flex flex-wrap gap-2 text-sm">{interests.map((interest) => <li key={interest} className="rounded-full bg-mist px-3 py-1">{interest}</li>)}</ul>
          </div>
        )}
        {children && <div className="mt-auto pt-1">{children}</div>}
        <div className="-mb-2 border-t border-line pt-1">
          <SafetyActions person={person} matchingId={matchingId} onBlocked={onBlocked} />
        </div>
      </div>
    </article>
  );
}
