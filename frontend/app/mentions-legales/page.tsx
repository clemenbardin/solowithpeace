import type { Metadata } from 'next';
import DocPage from '../../components/DocPage';

export const metadata: Metadata = { title: 'Mentions légales, SoloWithPeace' };

const SECTIONS = [
  ['Éditeur', 'SoloWithPeace est un projet étudiant réalisé par Jordan Jimenez, Branis Kaci et Clément Bardin. Adresse et contact : à compléter avant l’ouverture au public.'],
  ['Responsable de la publication', 'À compléter avant l’ouverture au public.'],
  ['Hébergement', 'Site et API : Render. Base de données : MongoDB Atlas. Coordonnées des hébergeurs : à compléter avant l’ouverture au public.'],
  ['Service proposé', 'SoloWithPeace met en relation des voyageurs et des habitants bénévoles. Le service ne vend ni hébergement, ni visite guidée, et ne vérifie pas l’identité des membres.'],
];

export default function LegalPage() {
  return (
    <DocPage
      title="Mentions légales"
      intro="Version provisoire, à compléter et à faire valider avant l’ouverture au public."
      sections={SECTIONS.map(([title, body], index) => ({ id: `section-${index + 1}`, title, content: <p>{body}</p> }))}
    />
  );
}
