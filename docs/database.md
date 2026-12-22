# Base de données — SoloWithPeace

## Technologie

**MongoDB 7** via **Mongoose 8** (ODM).

La connexion se fait via `backend/db/connection.js`, avec l'URI configurée dans la variable d'environnement `MONGO_URI`.

**Hébergement :** MongoDB Atlas (cloud) — le container `mongo` dans Docker Compose sert de base locale pour le développement hors-connexion.

---

## Collections

### `users`

Comptes utilisateurs de la plateforme.

| Champ | Type | Contraintes | Description |
|-------|------|-------------|-------------|
| `_id` | ObjectId | auto | Identifiant unique MongoDB |
| `email` | String | unique, lowercase, trim, required | Adresse email (identifiant de connexion) |
| `password` | String | absent pour un compte Google | Hash bcrypt (12 rounds) |
| `googleId` | String | unique, sparse | Identifiant Google |
| `emailVerifiedAt` | Date | — | Date de confirmation de l'email |
| `name` | String | required, trim | Nom affiché |
| `role` | String | `Voyageur` / `Local` / `Admin` | Rôle de l'utilisateur |
| `bio` | String | 500 max | Présentation publique |
| `interests` | [String] | liste de `constants/profile.js` | Centres d'intérêt |
| `preferences` | Object | `timeSlots`, `activityTypes`, `groupSize` | Préférences de rencontre (privées) |
| `local` | { city, cityKey, weekdays, paused } | profil `Local` | Ville, jours disponibles, mise en pause |
| `onboardingCompletedAt` | Date | — | Fin de l'onboarding |
| `consents` | [{ version, acceptedAt }] | — | Journal de consentement |
| `avatar_initials` | String | 2 majuscules | Initiales générées depuis `name` |
| `createdAt` | Date | auto (timestamps) | Date de création |
| `updatedAt` | Date | auto (timestamps) | Date de dernière modification |

**Index :** `{ email: 1 }` unique, `{ googleId: 1 }` unique, `{ interests: 1 }`

### `refreshtokens` et `emailtokens`

Sessions (7 jours) et liens envoyés par email (24 h pour confirmer, 1 h pour réinitialiser). Seul le hash SHA-256 du token est stocké ; un index TTL supprime les entrées expirées.

### `trips`

Voyages personnels, visibles par leur seul propriétaire.

| Champ | Type | Contraintes | Description |
|-------|------|-------------|-------------|
| `owner` | ObjectId | ref: `User`, required | Voyageur |
| `destination` | String | required | Ville affichée |
| `destinationKey` | String | required | Ville normalisée (« Barcelona » → `barcelone`), utilisée pour comparer |
| `startDate`, `endDate` | Date | required, minuit UTC | Jours d'arrivée et de départ inclus |

Le statut (`upcoming`, `ongoing`, `completed`) est calculé à partir des dates.

**Index :** `{ destinationKey, startDate, endDate }`, `{ owner }`, TTL sur `endDate` : MongoDB supprime le voyage 30 jours après sa fin.

> Les anciens voyages de groupe éventuellement présents dans la collection n'ont pas d'`owner` : l'API les ignore. Ils ne sont pas supprimés automatiquement, pas plus que l'ancienne collection `activities`.

### `testimonials`

Témoignages de voyageurs affichés sur la page d'accueil.

| Champ | Type | Contraintes | Description |
|-------|------|-------------|-------------|
| `_id` | ObjectId | auto | Identifiant unique |
| `author_name` | String | required | Nom complet de l'auteur |
| `author_initials` | String | required | Initiales (ex: `"JD"`) |
| `author_color` | String | default: `'emerald'` | Couleur avatar |
| `quote_title` | String | required | Titre du témoignage |
| `quote_body` | String | required | Corps du témoignage |
| `subtitle` | String | — | Sous-titre optionnel |
| `createdAt` | Date | auto | Date de création |

**Tri par défaut :** `{ createdAt: 1 }` (ordre chronologique)

---

## Seed (données de test)

Peupler la base avec les données de développement :

```bash
# Première fois (ajoute les données sans supprimer l'existant)
docker compose exec backend npm run seed

# Réinitialisation complète (supprime tout et réinsère)
docker compose exec backend npm run seed:reset
```

Le script insère : **5 comptes fixes** et des voyageurs générés, un **voyage personnel** par voyageur, **4 témoignages**.

### Comptes de test

| Email | Mot de passe | Rôle |
|-------|-------------|------|
| admin@admin.com | admin | Admin |
| alice@example.com | alice123 | Voyageur |
| bob@example.com | bob123 | Voyageur |
| user@user.com | user | Voyageur |
| amina@example.com | amina123 | Local |

### Voyages de test

| Destination | Catégorie | Places |
|------------|----------|--------|
| Kyoto, Japon | culture | 8 |
| Patagonie, Argentine | nature | 6 |
| Barcelone, Espagne | urban | 10 |
| Marrakech, Maroc | culture | 8 |
| Islande | nature | 4 |
| Thaïlande | plage | 12 |

---

## Connexion et gestion des erreurs

**Fichier :** `backend/db/connection.js`

```
MONGO_URI (env) → mongoose.connect() → connecté / erreur fatale (process.exit(1))
```

En mode `NODE_ENV=test`, la connexion est remplacée par `mongodb-memory-server` : une instance MongoDB en mémoire, isolée, détruite après chaque suite de tests.

---

## Conventions de modèles

Tous les modèles Mongoose (`backend/models/`) utilisent :
- `{ timestamps: true }` — génère automatiquement `createdAt` et `updatedAt`
- `toJSON: { virtuals: true }` — expose `id` (string) comme alias de `_id` dans les réponses JSON
- Validation côté schéma pour les champs `required` (pas de validation côté route)
