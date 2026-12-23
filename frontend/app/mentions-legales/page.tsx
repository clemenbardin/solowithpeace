import type { Metadata } from 'next';
import { AuthShell } from '../../components/AuthShell';

export const metadata: Metadata = { title: 'Mentions légales — SoloWithPeace' };

const SECTIONS = [
  ['Éditeur', 'SoloWithPeace est un projet étudiant réalisé par Jordan Jimenez, Branis Kaci et Clément Bardin. Adresse et contact : à compléter avant l’ouverture au public.'],
  ['Responsable de la publication', 'À compléter avant l’ouverture au public.'],
  ['Hébergement', 'Site et API : Render. Base de données : MongoDB Atlas. Coordonnées des hébergeurs : à compléter avant l’ouverture au public.'],
  ['Service proposé', 'SoloWithPeace met en relation des voyageurs et des habitants bénévoles. Le service ne vend ni hébergement, ni visite guidée, et ne vérifie pas l’identité des membres.'],
];

export default function LegalPage() {
  return (
    <AuthShell title="Mentions légales" subtitle="Version provisoire, à compléter et à faire valider avant l’ouverture au public.">
      <div className="flex flex-col gap-5">
        {SECTIONS.map(([title, body]) => (
          <section key={title}>
            <h2 className="font-semibold">{title}</h2>
            <p className="mt-1 text-sm leading-6 text-zinc-700">{body}</p>
          </section>
        ))}
      </div>
    </AuthShell>
  );
}
