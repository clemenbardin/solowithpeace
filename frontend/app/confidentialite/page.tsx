import type { Metadata } from 'next';
import { AuthShell } from '../../components/AuthShell';

export const metadata: Metadata = { title: 'Politique de confidentialité — SoloWithPeace' };

const SECTIONS = [
  ['Données collectées', 'Votre nom, votre adresse email, votre rôle, vos centres d’intérêt, vos préférences de rencontre, la bio que vous écrivez, les messages que vous échangez, vos voyages (ville et dates) ou, si vous êtes sur place, votre ville et vos jours disponibles. Votre mot de passe est conservé uniquement sous forme hachée.'],
  ['Utilisation', 'Ces données servent à gérer votre compte et à vous proposer des profils compatibles.'],
  ['Ce que voient les autres', 'Votre prénom, vos initiales, votre rôle, vos centres d’intérêt et votre bio sont proposés aux membres compatibles avec la ville où vous vous croisez, et vos jours disponibles si vous êtes un habitant. Les jours communs d’un séjour ne sont montrés qu’à la personne que vous contactez, ou dont vous acceptez la demande. Votre nom complet, votre email, vos préférences et vos autres dates ne sont jamais affichés.'],
  ['Vos messages', 'Ils ne sont affichés qu’à vous et à votre contact. Ils sont chiffrés dans notre base de données, mais pas de bout en bout : le service peut techniquement les déchiffrer. Votre contact voit quand vous écrivez et quand vous avez lu ses messages.'],
  ['Blocages et signalements', 'Si vous bloquez une personne, nous gardons ce choix pour que vous ne soyez plus mis en relation. Si vous en signalez une, nous gardons votre identité, la sienne, le motif, vos précisions et une copie chiffrée des 20 derniers messages de votre conversation, si elle existe. Les administrateurs peuvent lire cette copie pour décider, mais pas le reste de vos conversations. Nous ne disons pas à la personne qui l’a signalée. Un signalement est rendu anonyme après 12 mois.'],
  ['Durée de conservation', 'Un voyage, les demandes de contact et les conversations liées sont supprimés automatiquement 30 jours après la fin. Supprimer un voyage efface aussi ses conversations, pour les deux personnes. La trace des demandes envoyées et des dates essayées pour un voyage est gardée 7 jours, pour éviter les abus. Vous pouvez aussi le supprimer à tout moment.'],
  ['Vos droits', 'Depuis vos paramètres, vous pouvez corriger votre profil, télécharger vos données et supprimer votre compte. La suppression est immédiate : profil, voyages, demandes, conversations et messages sont effacés, et les signalements qui vous concernent ne gardent plus votre identité ni vos messages.'],
  ['Cookies', 'Un seul cookie, indispensable, garde votre session ouverte pendant 7 jours. Si vous utilisez la connexion Google, Google peut déposer ses propres cookies.'],
];

export default function PrivacyPage() {
  return (
    <AuthShell title="Politique de confidentialité" subtitle="Version provisoire, à faire valider juridiquement avant l’ouverture au public.">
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
