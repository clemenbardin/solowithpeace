type Person = { firstName: string; avatar_initials?: string };

// Une teinte stable par prénom, pour distinguer les personnes d'un coup d'œil.
const TINTS = ['bg-[#f9d9b0]', 'bg-[#cfe0ef]', 'bg-[#cfe6cf]', 'bg-[#f3cfcf]', 'bg-[#ddd6ee]'];

export default function Avatar({ person, size = 'h-16 w-16 text-xl' }: { person: Person; size?: string }) {
  const tint = [...person.firstName].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % TINTS.length;
  return (
    <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-full font-bold text-ink ring-4 ring-white ${size} ${TINTS[tint]}`}>
      {person.avatar_initials || person.firstName[0]}
    </span>
  );
}
