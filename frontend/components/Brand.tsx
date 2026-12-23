import Link from 'next/link';

// Le repère orange reprend celui du logo.
export default function Brand({ inverse = false }: { inverse?: boolean }) {
  return (
    <Link href="/" className={`inline-flex min-h-11 items-center gap-2 text-base font-bold tracking-tight ${inverse ? 'text-white focus-visible:outline-white' : 'text-primary'}`}>
      <svg aria-hidden="true" viewBox="0 0 20 26" className="h-6 w-auto">
        <path d="M10 0a10 10 0 0 0-10 10c0 7 10 16 10 16s10-9 10-16A10 10 0 0 0 10 0Z" className="fill-accent" />
        <circle cx="10" cy="10" r="4" className={inverse ? 'fill-primary' : 'fill-white'} />
      </svg>
      SoloWithPeace
    </Link>
  );
}
