type Person = { firstName: string; avatar_initials?: string; role: string };

export default function Avatar({ person, size = 'h-12 w-12' }: { person: Person; size?: string }) {
  return (
    <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-full text-sm font-bold ${size} ${person.role === 'Local' ? 'bg-accent-soft text-ink' : 'bg-primary text-white'}`}>
      {person.avatar_initials || person.firstName[0]}
    </span>
  );
}
