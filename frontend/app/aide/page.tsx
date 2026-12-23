import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import DocPage from '../../components/DocPage';
import { LINK } from '../../components/ui';

export const metadata: Metadata = {
  title: 'Aide, SoloWithPeace',
  description: 'Créer un compte, déclarer un voyage, rencontrer des personnes compatibles, discuter, signaler et gérer ses données.',
};

type Topic = {
  id: string;
  title: string;
  purpose: string;
  steps: ReactNode[]; // les numéros des captures renvoient à ces étapes
  capture: string;
  height: number;
  questions: [string, string][];
};

// Captures : public/aide, régénérées par `npm run captures`.
const TOPICS: Topic[] = [
  {
    id: 'inscription',
    title: 'Créer un compte',
    purpose: 'Votre compte garde votre profil et vos voyages. Il permet de vous proposer des personnes compatibles.',
    steps: [
      'Indiquez votre nom, votre email et un mot de passe d’au moins 8 caractères.',
      'Lisez la politique de confidentialité, puis cochez la case.',
      'Appuyez sur « Créer mon compte ».',
      'Répondez aux 4 étapes du profil : votre rôle, vos intérêts, vos préférences et votre bio.',
      'Ouvrez le lien reçu par email pour confirmer votre adresse.',
    ],
    capture: 'inscription',
    height: 830,
    questions: [
      ['Je n’ai pas reçu l’email de confirmation.', 'Regardez dans les indésirables. Depuis votre tableau de bord, « Renvoyer le lien » vous en envoie un nouveau.'],
      ['Voyageur ou habitant : que choisir ?', 'Choisissez « Je voyage en solo » si vous partez, « Je suis sur place » si vous voulez faire découvrir votre ville. Vous pouvez changer dans vos paramètres.'],
      ['J’ai oublié mon mot de passe.', 'Sur la page de connexion, appuyez sur « Mot de passe oublié ? ». Le lien reçu est valable 1 heure.'],
    ],
  },
  {
    id: 'voyages',
    title: 'Déclarer un voyage',
    purpose: 'Votre ville et vos dates servent à trouver qui sera sur place en même temps que vous.',
    steps: [
      'Ouvrez « Voyages » et indiquez la ville.',
      'Choisissez votre date d’arrivée et votre date de départ.',
      'Appuyez sur « Ajouter ce voyage ». Les personnes compatibles s’affichent aussitôt.',
    ],
    capture: 'voyages',
    height: 640,
    questions: [
      ['Mes dates ont changé.', 'Ouvrez le voyage, puis « Modifier la ville ou les dates ». Les demandes en attente qui ne correspondent plus sont retirées.'],
      ['Je suis habitant, je ne voyage pas.', 'Ouvrez « Disponibilités » : indiquez votre ville et vos jours libres. Vous pouvez faire une pause à tout moment.'],
      ['Que devient un voyage terminé ?', 'Il est supprimé automatiquement 30 jours après votre départ, avec ses conversations.'],
    ],
  },
  {
    id: 'suggestions',
    title: 'Trouver des personnes compatibles',
    purpose: 'Pour chaque voyage, vous voyez les membres présents aux mêmes dates qui partagent vos centres d’intérêt.',
    steps: [
      'Ouvrez un voyage et regardez le pourcentage de compatibilité de chaque personne.',
      'Vérifiez vos centres d’intérêt en commun.',
      'Appuyez sur « Demander un contact ». La personne est libre d’accepter ou de refuser.',
      'Suivez sa réponse dans « Contacts ».',
    ],
    capture: 'suggestions',
    height: 640,
    questions: [
      ['Personne n’apparaît.', 'Seuls les profils compatibles à 40 % ou plus sont proposés. Ajoutez des centres d’intérêt, ou revenez plus tard : de nouveaux profils arrivent d’ici votre départ.'],
      ['Que voit la personne que je contacte ?', 'Votre prénom, votre bio, vos centres d’intérêt et vos jours en commun. Jamais votre nom complet ni votre email.'],
    ],
  },
  {
    id: 'messagerie',
    title: 'Discuter',
    purpose: 'La conversation s’ouvre quand les deux personnes sont d’accord. Elle sert à préparer votre rencontre.',
    steps: [
      'Dans « Contacts », appuyez sur « Écrire à » suivi du prénom, puis écrivez votre message.',
      'Appuyez sur « Envoyer ».',
      'La mention « Lu » apparaît quand votre contact a vu votre dernier message.',
    ],
    capture: 'messagerie',
    height: 740,
    questions: [
      ['Qui peut lire mes messages ?', 'Vous et votre contact. Ils sont chiffrés dans notre base de données. Si l’un de vous signale l’autre, les 20 derniers messages sont transmis aux administrateurs.'],
      ['Pourquoi ne puis-je plus écrire ?', 'Quand le séjour est terminé, la conversation passe en lecture seule. Elle est supprimée 30 jours plus tard.'],
    ],
  },
  {
    id: 'signalement',
    title: 'Signaler ou bloquer',
    purpose: 'Signalez un comportement qui vous met mal à l’aise. Bloquez une personne pour ne plus avoir de contact avec elle. En cas de danger immédiat, appelez le 112.',
    steps: [
      'Appuyez sur « Signaler », en bas du profil ou en haut de la conversation.',
      'Choisissez ce qui s’est passé.',
      'Ajoutez des précisions si vous le souhaitez.',
      'Cochez la case si vous voulez aussi bloquer la personne.',
      'Appuyez sur « Envoyer le signalement ».',
      <>Suivez son examen dans <Link key="lien" href="/signalements" className={LINK}>Mes signalements</Link>.</>,
    ],
    capture: 'signalement',
    height: 740,
    questions: [
      ['La personne sait-elle que je l’ai signalée ?', 'Non. Nous ne lui disons jamais qui l’a signalée.'],
      ['Que se passe-t-il ensuite ?', 'Un administrateur lit votre signalement. Il peut le classer, avertir la personne, la suspendre ou fermer son compte.'],
      ['Puis-je annuler un blocage ?', 'Non, il est définitif. Si vous avez une conversation, elle est fermée pour vous deux.'],
    ],
  },
  {
    id: 'confidentialite',
    title: 'Gérer vos données',
    purpose: 'Vous pouvez à tout moment récupérer vos données, les corriger ou supprimer votre compte.',
    steps: [
      'Ouvrez « Paramètres » pour corriger votre nom ou votre profil.',
      'Appuyez sur « Télécharger mes données » pour en recevoir une copie.',
      'Appuyez sur « Supprimer mon compte » pour tout effacer.',
    ],
    capture: 'confidentialite',
    height: 760,
    questions: [
      ['La suppression est-elle définitive ?', 'Oui. Votre profil, vos voyages et vos conversations sont effacés tout de suite, y compris pour vos contacts.'],
      ['Que voient les autres membres ?', 'Votre prénom, vos initiales, votre rôle, vos centres d’intérêt et votre bio. Vos jours en commun ne sont montrés qu’à la personne concernée.'],
    ],
  },
];

function TopicHelp({ title, purpose, steps, capture, height, questions }: Topic) {
  return (
    <>
      <p>{purpose}</p>
      <h3 className="mt-2 font-semibold">Comment faire</h3>
      <ol className="flex flex-col gap-3">
        {steps.map((step, index) => (
          <li key={index} className="flex gap-3">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-bold">{index + 1}</span>
            <span>{step}</span>
          </li>
        ))}
      </ol>
      <Image src={`/aide/${capture}.png`} alt={`Écran « ${title} ». Les numéros renvoient aux étapes ci-dessus.`} width={390} height={height} className="my-3 h-auto w-full max-w-sm rounded-card border border-line" />
      <h3 className="font-semibold">Questions fréquentes</h3>
      <div className="divide-y divide-line border-y border-line">
        {questions.map(([question, answer]) => (
          <details key={question} className="py-1">
            <summary className="min-h-11 cursor-pointer py-2 font-medium">{question}</summary>
            <p className="pb-3">{answer}</p>
          </details>
        ))}
      </div>
    </>
  );
}

export default function HelpPage() {
  return (
    <DocPage
      title="Aide"
      intro="Chaque sujet explique à quoi il sert, comment faire et répond aux questions fréquentes."
      sections={TOPICS.map((topic) => ({ id: topic.id, title: topic.title, content: <TopicHelp {...topic} /> }))}
    />
  );
}
