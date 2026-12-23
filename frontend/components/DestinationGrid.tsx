import Link from 'next/link';
import { cityPhoto } from '../lib/photos';
import Photo from './Photo';

const CITIES = ['Lisbonne', 'Rome', 'Copenhague', 'Kyoto', 'Marrakech', 'Amsterdam'];

// `hrefFor` : un membre ouvre le formulaire de voyage déjà rempli, un visiteur l'inscription.
export default function DestinationGrid({ hrefFor }: { hrefFor: (city: string) => string }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
      {CITIES.map((city) => (
        <li key={city}>
          <Link href={hrefFor(city)} className="block rounded-modal">
            <Photo src={cityPhoto(city)} sizes="(min-width: 1024px) 370px, 50vw" shade="soft" className="aspect-square items-end rounded-modal p-4 text-xl font-bold text-white sm:aspect-4/3 sm:p-5 sm:text-2xl">{city}</Photo>
          </Link>
        </li>
      ))}
    </ul>
  );
}
