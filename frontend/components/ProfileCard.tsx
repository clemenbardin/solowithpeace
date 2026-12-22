import type { ReactNode } from 'react';
import type { Person } from '../lib/matches';

type Props = { person: Person; score: number; when: string; sharedInterests?: string[]; children?: ReactNode };

export default function ProfileCard({ person, score, when, sharedInterests, children }: Props) {
  const interests = sharedInterests ?? person.interests;
  return (
    <article aria-label={person.firstName} className="rounded-3xl border border-zinc-200 bg-white/80 p-5 sm:p-6">
      <div className="flex items-start gap-4">
        <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-sm font-bold text-white">
          {person.avatar_initials || person.firstName[0]}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <h3 className="text-lg font-bold">{person.firstName}</h3>
            <p className="text-sm font-semibold text-emerald-800">{score} % compatible</p>
          </div>
          <p className="text-sm text-zinc-600">{person.role === 'Local' ? 'Habite sur place, bénévole' : 'En voyage'}</p>
        </div>
      </div>
      <p className="mt-4 text-sm font-semibold">{when}</p>
      {person.bio && <p className="mt-2 whitespace-pre-line break-words text-sm leading-6 text-zinc-700">{person.bio}</p>}
      <p className="mt-2 text-sm text-zinc-700">{sharedInterests ? 'En commun : ' : 'Aime : '}{interests.join(', ')}</p>
      {children && <div className="mt-5">{children}</div>}
    </article>
  );
}
