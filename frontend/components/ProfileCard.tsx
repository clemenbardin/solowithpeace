import type { ReactNode } from 'react';
import type { Person } from '../lib/matches';
import Avatar from './Avatar';
import SafetyActions from './SafetyActions';
import { CARD } from './ui';

type Props = {
  person: Person;
  score: number;
  when: string;
  strip?: ReactNode; // jours communs, en image
  sharedInterests?: string[];
  matchingId?: string;
  onBlocked: () => void;
  children?: ReactNode;
};

export default function ProfileCard({ person, score, when, strip, sharedInterests, matchingId, onBlocked, children }: Props) {
  const interests = sharedInterests ?? person.interests;
  return (
    <article aria-label={person.firstName} className={`${CARD} flex flex-col gap-4`}>
      <div className="flex items-center gap-4">
        <Avatar person={person} />
        <div className="min-w-0 flex-1">
          <h3 className="text-xl font-bold [overflow-wrap:anywhere]">{person.firstName}</h3>
          <p className="text-sm text-muted">{person.role === 'Local' ? 'Habite sur place, bénévole' : 'En voyage'}</p>
        </div>
        <p className="shrink-0 text-sm font-semibold text-success">{score} % compatible</p>
      </div>
      <div className="flex flex-col gap-2">
        <p className="text-sm font-semibold">{when}</p>
        {strip}
      </div>
      {person.bio && <p className="max-w-prose whitespace-pre-line leading-6 [overflow-wrap:anywhere]">{person.bio}</p>}
      {interests.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-semibold">{sharedInterests ? 'En commun' : 'Aime'}</span>
          <ul className="contents">{interests.map((interest) => <li key={interest} className="rounded-control bg-mist px-2.5 py-1">{interest}</li>)}</ul>
        </div>
      )}
      {children && <div>{children}</div>}
      <div className="-mb-2 border-t border-line pt-1">
        <SafetyActions person={person} matchingId={matchingId} onBlocked={onBlocked} />
      </div>
    </article>
  );
}
