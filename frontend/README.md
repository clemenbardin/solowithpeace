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
| `primary` | Marque, boutons, liens |
| `accent` | Sélection et jours en commun. Texte foncé dessus ; jamais en texte sur blanc (contraste insuffisant) |
| `success`, `danger` | Validation ; erreurs et signalements. Jamais en décoration |
| `ink`, `muted` | Texte, texte secondaire (`muted` uniquement sur fond blanc) |
| `mist`, `line` | Fonds, séparateurs |
| `rounded-control`, `rounded-card`, `rounded-modal` | 4, 8 et 16 px |

- Police : Inter, servie par le site. Icônes : Lucide uniquement, avec `aria-hidden`.
- Zones tactiles : 44 px au minimum.
- Styles des boutons, liens, cartes et champs : `components/ui.ts`.
- La bande de jours (`components/DayStrip.tsx`) est l'élément reconnaissable du produit : bleu pour mes jours, orange pour les jours en commun ou disponibles. Les dates sont toujours écrites à côté.

## Gabarits

| Composant | Pages |
|-----------|-------|
| `MemberShell` | Espace membre et administration : onglets en bas sur mobile, en haut ensuite |
| `AuthShell` | Connexion, inscription, profil, messages simples |
| `DocPage` | Aide et textes légaux |
