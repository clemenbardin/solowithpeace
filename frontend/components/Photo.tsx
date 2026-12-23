import type { ReactNode } from 'react';
import Image from 'next/image';

type Props = { src: string; sizes: string; preload?: boolean; shade?: 'soft' | 'strong'; className?: string; children?: ReactNode };

// Photo de fond, décorative : le nom de la ville est toujours écrit dessus ou à côté. `shade` assombrit le bas pour y lire du texte blanc : `soft` pour un titre court, `strong` pour plusieurs lignes.
export default function Photo({ src, sizes, preload, shade, className = '', children }: Props) {
  return (
    <span className={`relative isolate flex overflow-hidden bg-ink ${className}`}>
      <Image src={src} alt="" fill sizes={sizes} preload={preload} className="-z-10 object-cover" />
      {shade && <span className={`absolute inset-0 -z-10 bg-linear-to-t ${shade === 'soft' ? 'from-black/80 via-black/15 to-transparent' : 'from-black/85 via-black/55 to-black/10'}`} />}
      {children}
    </span>
  );
}
