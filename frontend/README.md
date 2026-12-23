# Interface SoloWithPeace

Next.js 16, React 19, Tailwind 4. Installation et variables : voir le [readme principal](../readme.md).

```bash
npm run dev        # http://localhost:3000, l'API doit tourner sur le port 5000
npm test           # tests unitaires
npm run e2e        # Playwright, avec une base de démonstration (npm run seed côté backend)
npm run captures   # régénère les captures annotées de /aide, sur une base fraîchement remplie
```

## Charte graphique

La charte vient du cahier des charges (§7.3). Les valeurs sont définies une seule fois dans `app/globals.css`.

| Nom | Usage |
|-----|-------|
| `primary` | Boutons, liens, sélection. Pas de grands aplats : les photos portent la page |
| `accent` | Petites touches : onglet actif, pastille. Jamais en texte sur blanc (contraste insuffisant) |
| `success`, `danger` | Validation ; erreurs et signalements. Jamais en décoration |
| `ink`, `muted` | Texte, texte secondaire (`muted` uniquement sur fond blanc) |
| `mist`, `line` | Fonds, séparateurs |
| `rounded-control`, `rounded-card`, `rounded-modal` | 4, 8 et 16 px |

- Police : Inter, servie par le site. Icônes : Lucide uniquement, avec `aria-hidden`.
- Zones tactiles : 44 px au minimum.
- Styles des boutons, liens, cartes et champs : `components/ui.ts`.
- Photos : `components/Photo.tsx` et `lib/photos.ts`. Fichiers dans `public/photos`, issus d'Unsplash (licence libre, usage commercial autorisé). Une ville sans photo reçoit `carte.webp`. Pour en ajouter une : déposer le fichier et compléter la liste.

## Gabarits

| Composant | Pages |
|-----------|-------|
| `MemberShell` | Espace membre et administration : onglets en bas sur mobile, en haut ensuite |
| `AuthShell` | Connexion, inscription, profil, messages simples |
| `DocPage` | Aide et textes légaux |
