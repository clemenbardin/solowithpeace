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
| `suspendedUntil`, `bannedAt` | Date | — | Sanctions de la modération, vérifiées à chaque requête |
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

### `matchings`

Demandes de contact. Les suggestions sont calculées à la volée et ne sont pas stockées.

| Champ | Type | Description |
|-------|------|-------------|
| `key` | String, unique | Les deux voyages triés, ou `voyage:local:membre` : une seule demande possible, quel que soit celui qui la fait |
| `requester`, `recipient` | ObjectId → `User` | Demandeur, destinataire |
| `requesterTrip`, `recipientTrip` | ObjectId → `Trip` | `recipientTrip` absent si le destinataire est un local |
| `recipientStart`, `recipientEnd` | Date | Séjour du destinataire lors de la demande ; se réduit, ne s'élargit jamais |
| `city`, `startDate`, `endDate` | String, Date | Ville et jours communs |
| `score` | Number | 40 à 100, au moment de la demande |
| `status` | String | `pending`, `accepted`, `declined` |

**Index :** `{ key }` unique, demandeur, destinataire, voyages, TTL 30 jours après `endDate`.

**Score** (`services/scoring.js`) : intérêts 60 %, préférences 25 % (horaires, activités, taille de groupe à parts égales), type de profil 15 % (local : 15 points, voyageur : 7,5 — choix de l'équipe, le CDC ne le précise pas). Conditions préalables : même ville, jours communs, au moins un intérêt partagé, profil complet, email confirmé.

### `conversations`

Un document par message (modèle `Message`).

| Champ | Type | Description |
|-------|------|-------------|
| `matching`, `sender` | ObjectId | Contact accepté, auteur |
| `body` | String | Texte chiffré en AES-256-GCM : `clé.iv.tag.données` |
| `clientId` | String | UUID choisi par le navigateur : un renvoi ne crée pas de doublon |
| `readAt` | Date | Lecture par le destinataire, ou `null` |
| `endDate` | Date | Fin du séjour commun |
| `createdAt` | Date | Envoi |

**Index :** `{ matching, _id }`, `{ matching, sender, clientId }` unique, TTL 30 jours après `endDate`. Lecture seule dès le séjour commun terminé (un jour de marge) ; les jours convenus à l'acceptation ne changent plus, même si un voyage est modifié. Supprimer un voyage supprime ses messages.

**Rotation de clé :** placer la nouvelle clé en tête de `MESSAGE_KEYS` et garder l'ancienne tant que des messages l'utilisent. Une clé perdue rend ses messages illisibles.

### `blocks`

Une entrée par paire, valable dans les deux sens : `userA` et `userB` (identifiants triés, couple unique), `blockedBy`, `createdAt`. Bloquer supprime les demandes en attente. Un contact accepté et ses messages restent en base jusqu'à leur expiration, mais plus aucun des deux membres n'y accède.

### `reports`

| Champ | Type | Description |
|-------|------|-------------|
| `author`, `target` | ObjectId → `User` | Auteur, personne signalée |
| `matching` | ObjectId → `Matching` | Contact concerné, absent depuis une suggestion |
| `reason`, `details` | String | Motif (`constants/moderation.js`), précisions (1000 max) |
| `priority` | Boolean | Menaces ou mineurs : traités en premier |
| `evidence` | [{ sender, body, createdAt }] | Copie chiffrée des 20 derniers messages |
| `status` | String | `pending`, `resolved`, `dismissed` |
| `decision`, `decidedBy`, `decidedAt` | String, ObjectId, Date | `dismissed`, `warning`, `suspension`, `ban` |
| `anonymizedAt` | Date | Anonymisation après 12 mois |

**Index :** `{ status, priority, createdAt }` pour la file de modération, `{ author, createdAt }`, `{ target }`. Une tâche quotidienne (`services/retention.js`) anonymise les signalements après 12 mois.

### `contactattempts`

Trace `requester` / `recipient` de chaque demande envoyée, gardée 7 jours même si le voyage est supprimé. Couple unique : pas de relance de la même personne pendant ce délai, et 20 demandes au plus par 24 h.

### `tripquotas`

Un document par membre et par ville : dates essayées, gardées 7 jours même si le voyage est supprimé. Au plus 4 par ville : au-delà, l'API répond 429, pour empêcher de déduire les dates d'une autre personne en déplaçant son propre séjour.

> Les anciennes collections `testimonials` et `activities` ne sont plus utilisées ni supprimées automatiquement.

---

## Seed (données de test)

Peupler la base avec les données de développement :

```bash
# Première fois (ajoute les données sans supprimer l'existant)
docker compose exec backend npm run seed

# Réinitialisation complète (supprime tout et réinsère)
docker compose exec backend npm run seed:reset
```

Le script insère : **8 comptes fixes** et des voyageurs générés, un **voyage personnel** par voyageur. Alice, Léa et Thomas sont à Barcelone aux mêmes dates, avec Amina sur place.

### Comptes de test

| Email | Mot de passe | Rôle |
|-------|-------------|------|
| admin@admin.com | admin | Admin |
| alice@example.com | alice123 | Voyageur |
| bob@example.com | bob123 | Voyageur |
| lea@example.com | lea123 | Voyageur |
| thomas@example.com | thomas123 | Voyageur |
| user@user.com | user | Voyageur |
| amina@example.com | amina123 | Local (Barcelone) |
| karim@example.com | karim123 | Local (Lyon) |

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
