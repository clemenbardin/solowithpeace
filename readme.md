# SoloWithPeace — Plateforme de mise en relation pour voyageurs solos

**SoloWithPeace** est une plateforme sociale destinée aux voyageurs solos : chacun déclare ses propres voyages ou ses disponibilités sur place, puis découvre des profils compatibles leur demande un contact, puis échange avec eux par messages.

Stack : **Next.js 16** (frontend) · **Express 5** (backend) · **MongoDB 7**

---

## Équipe et répartition

| Membre | Rôle | Responsabilités |
|--------|------|-----------------|
| **Jordan Jimenez** | Lead DevOps / Backend | Infrastructure Docker, CI/CD, API Express |
| **Branis Kaci** | Fullstack | Routes backend, modèles MongoDB, composants frontend |
| **Clément Bardin** | Frontend / QA | Pages Next.js, tests React Testing Library, UX |

---

## Sommaire

- [Architecture](#architecture)
- [Démarrage rapide](#démarrage-rapide)
- [Structure du projet](#structure-du-projet)
- [Stack technique](#stack-technique)
- [Variables d'environnement](#variables-denvironnement)
- [API REST](#api-rest)
- [Tests](#tests)
- [Pipeline CI/CD](#pipeline-cicd)
- [Production](#production)
- [Documentation](#documentation)

---

## Architecture

```
┌──────────────────────────────────────────────────────────────┐
│                    Navigateur (port 3000)                    │
└───────────────────────────┬──────────────────────────────────┘
                            │ HTTP
┌───────────────────────────▼──────────────────────────────────┐
│  solo-network (Docker bridge)                                │
│                                                              │
│  ┌──────────────────┐   /api/* proxy   ┌─────────────────┐  │
│  │   Next.js 16     │ ───────────────► │   Express 5     │  │
│  │   :3000          │                  │   :5000         │  │
│  └──────────────────┘                  └────────┬────────┘  │
│                                                 │ Mongoose  │
│                                        ┌────────▼────────┐  │
│                                        │    MongoDB 7    │  │
│                                        │     :27017      │  │
│                                        └─────────────────┘  │
└──────────────────────────────────────────────────────────────┘
```

Voir [docs/architecture.md](docs/architecture.md) pour les diagrammes détaillés et les choix techniques justifiés.

---

## Démarrage rapide

### Prérequis

- **Docker** et **Docker Compose** (recommandé)
- ou **Node.js 20+** pour le mode développement local

### Option 1 — Docker Compose (recommandé)

```bash
# 1. Cloner le projet
git clone https://github.com/VOTRE_ORG/solowithpeace.git
cd solowithpeace

# 2. Configurer les variables d'environnement
cp .env.example .env
# Éditer .env : renseigner MONGO_URI, JWT_SECRET et MESSAGE_KEYS

# 3. Démarrer tous les services
docker compose up -d

# 4. Peupler la base de données (première fois)
docker compose exec backend npm run seed
```

**Services disponibles :**

| Service | URL | Description |
|---------|-----|-------------|
| Frontend | http://localhost:3000 | Interface utilisateur Next.js |
| Backend API | http://localhost:5000 | API REST Express |
| Health check | http://localhost:5000/api/health | État du service |
| Métriques | http://localhost:5000/metrics | Endpoint Prometheus scrape |

### Option 2 — Développement local (sans Docker)

```bash
# Backend
cd backend
npm install
cp .env.example .env    # adapter MONGO_URI, JWT_SECRET et MESSAGE_KEYS
npm run dev             # → http://localhost:5000

# Frontend (dans un autre terminal)
cd frontend
npm install
npm run dev             # → http://localhost:3000
```

### Commandes Docker utiles

```bash
# Voir les logs en temps réel
docker compose logs -f

# Arrêter les services
docker compose down

# Reset complet (supprime les volumes)
docker compose down -v

# Rebuild après modification du code
docker compose up --build

# Accéder au shell d'un container
docker compose exec backend sh
docker compose exec frontend sh

# Réinitialiser la base de données
docker compose exec backend npm run seed:reset
```

---

## Structure du projet

```
solowithpeace/
├── .github/
│   └── workflows/
│       ├── ci.yml                  # Lint + tests (matrix Node 20/22)
│       ├── docker.yml              # Build & push images (main + tags)
│       └── deploy-staging.yml      # Images staging (develop)
├── .husky/
│   └── pre-commit                  # Hook ESLint pré-commit
├── backend/
│   ├── __tests__/                  # Tests Jest + Supertest
│   ├── db/                         # Connexion MongoDB + script seed
│   ├── metrics.js                  # Métriques applicatives (/metrics)
│   ├── models/                     # Schémas Mongoose (User, Trip, Matching, Message, Block, Report, jetons)
│   ├── routes/                     # Handlers Express (auth, users, trips, matchings, blocks, reports, flags)
│   ├── realtime.js                 # Messagerie Socket.IO
│   ├── app.js                      # Configuration Express + middleware
│   ├── index.js                    # Point d'entrée serveur
│   └── Dockerfile                  # Multi-stage : development / production
├── frontend/
│   ├── __tests__/                  # Tests Jest + React Testing Library
│   ├── app/                        # Pages Next.js (App Router)
│   │   ├── dashboard/              # Tableau de bord utilisateur
│   │   ├── login/                  # Page de connexion
│   │   └── register/               # Page d'inscription
│   ├── context/
│   │   └── AuthContext.tsx         # Gestion état authentification
│   ├── next.config.ts              # Proxy /api/* → backend:5000
│   └── Dockerfile                  # Multi-stage : development / production
├── docs/
│   ├── architecture.md             # Architecture + choix techniques justifiés
│   ├── database.md                 # Schémas MongoDB, seed, comptes de test
│   ├── devops.md                   # Workflow Git, CI/CD, tests, déploiement
│   ├── sre.md           # SLO, runbooks, procédures d'incident
│   └── retrospective.md            # Retour d'expérience
├── docker-compose.yml              # Environnement complet (développement)
├── .env.example                    # Template variables d'environnement
├── CONTRIBUTING.md                 # Guide de contribution
└── README.md
```

---

## Stack technique

| Couche | Technologie | Version | Justification |
|--------|-------------|---------|---------------|
| **Frontend** | Next.js + React | 16 / 19 | SSR, App Router, TypeScript natif, SEO |
| **Styling** | Tailwind CSS + Lucide | 4 / 1 | Couleurs, tailles et rayons du CDC définis une fois dans `globals.css` |
| **Backend** | Express | 5 | Léger, flexible, vaste écosystème |
| **Runtime** | Node.js (Alpine) | 24 | LTS récent, image Docker minimale |
| **Base de données** | MongoDB + Mongoose | 7 / 8 | Flexibilité schéma, hébergement Atlas cloud |
| **Authentification** | JWT + bcryptjs | — | Stateless, adapté aux API REST |
| **Métriques** | prom-client | 15 | Standard de facto Prometheus/Node.js |
| **Tests** | Jest + Supertest + RTL | 29 | Couverture unitaire + intégration |
| **CI/CD** | GitHub Actions | — | Natif GitHub, gratuit, matrix builds |
| **Conteneurs** | Docker multi-stage | — | Images optimisées, séparation dev/prod |
| **Qualité** | ESLint v9 + Husky | — | Cohérence code, pre-commit bloquant |

---

## Variables d'environnement

Copier `.env.example` vers `.env` et adapter les valeurs :

```env
# MongoDB Atlas
MONGO_URI=mongodb+srv://user:password@cluster.mongodb.net/?appName=SolowithPeace
MONGO_DB_NAME=solowithpeace

# Backend
JWT_SECRET=changer_ce_secret_en_production_64_caracteres_minimum
# Chiffrement des messages, à remplacer en production : openssl rand -base64 32
MESSAGE_KEYS=Y2xlLWRlLWRldi1zd3AtYS1uZS1wYXMtdXRpbGlzZXI=
NODE_ENV=development
PORT=5000

# Lien des emails (confirmation, mot de passe oublié)
APP_URL=http://localhost:3000
# Vide en développement : les emails s'affichent dans les logs du backend.
SMTP_URL=
MAIL_FROM=SoloWithPeace <no-reply@localhost>

# Même valeur côté backend et frontend : limite les requêtes par visiteur et non pour tout le site.
PROXY_SECRET=dev_proxy_secret
```

Le frontend utilise un proxy Next.js (`app/api/[...path]/route.ts`) qui redirige `/api/*` vers le backend : aucune variable côté frontend n'est nécessaire en développement. La messagerie se connecte directement au backend, à l'adresse `NEXT_PUBLIC_API_URL` lue au build (`http://localhost:5000` par défaut). Sans `SMTP_URL`, les emails s'affichent dans les logs du backend.

Logs du backend : JSON sur la sortie standard (lisibles en développement). `LOG_LEVEL` règle le niveau (`info` par défaut). `LOG_DIR` ajoute un fichier par jour, gardé 30 jours. Mots de passe, tokens et emails sont masqués.

---

## API REST

### Authentification

| Méthode | Endpoint | Auth | Description |
|---------|----------|------|-------------|
| `POST` | `/api/auth/register` | Non | Créer un compte (email, password, name, consent) |
| `POST` | `/api/auth/login` | Non | Se connecter → token de 15 min + cookie de session de 7 jours |
| `POST` | `/api/auth/google` | Non | Se connecter ou s'inscrire avec Google (idToken, consent) |
| `POST` | `/api/auth/refresh` | Cookie | Renouveler le token |
| `POST` | `/api/auth/logout` | Cookie | Fermer la session |
| `POST` | `/api/auth/forgot-password` | Non | Recevoir un lien de réinitialisation |
| `POST` | `/api/auth/reset-password` | Lien email | Choisir un nouveau mot de passe |
| `POST` | `/api/auth/verify-email` | Bearer JWT + lien email | Confirmer son adresse |
| `POST` | `/api/auth/resend-verification` | Bearer JWT | Renvoyer le lien de confirmation |

### Profil

| Méthode | Endpoint | Auth | Description |
|---------|----------|------|-------------|
| `GET` | `/api/users/me` | Bearer JWT | Profil courant |
| `PATCH` | `/api/users/me` | Bearer JWT | Modifier rôle, intérêts, préférences, bio, disponibilités d'un local ; terminer l'onboarding |
| `GET` | `/api/users/me/export` | Bearer JWT | Télécharger ses données (RGPD) |
| `DELETE` | `/api/users/me` | Bearer JWT + mot de passe | Supprimer le compte et ses données, immédiatement |

Erreurs : `{ code, message, details }`. Les routes des feature flags renvoient encore `{ error }`.

### Voyages personnels

Réservés à leur propriétaire : le voyage d'un autre membre répond 404.

| Méthode | Endpoint | Auth | Description |
|---------|----------|------|-------------|
| `GET` | `/api/trips` | Bearer JWT | Mes voyages |
| `POST` | `/api/trips` | Bearer JWT (voyageur) | Déclarer un voyage (destination, startDate, endDate) |
| `GET` | `/api/trips/:id` | Bearer JWT | Détail |
| `GET` | `/api/trips/:id/matches` | Bearer JWT, email confirmé | Profils compatibles (score ≥ 40) |
| `PUT` | `/api/trips/:id` | Bearer JWT | Modifier |
| `DELETE` | `/api/trips/:id` | Bearer JWT | Supprimer |

### Demandes de contact

| Méthode | Endpoint | Auth | Description |
|---------|----------|------|-------------|
| `GET` | `/api/matchings` | Bearer JWT | Demandes envoyées et reçues |
| `POST` | `/api/matchings` | Bearer JWT, email confirmé | Demander un contact (tripId, userId) |
| `PATCH` | `/api/matchings/:id` | Destinataire | Répondre (`accepted` ou `declined`) |
| `GET` | `/api/matchings/:id/messages?before=` | Les deux membres, contact accepté | 50 messages, du plus ancien au plus récent |

L'envoi, la saisie et la lecture passent par Socket.IO : voir [docs/architecture.md](docs/architecture.md#messagerie-temps-réel).

### Sécurité

| Méthode | Endpoint | Auth | Description |
|---------|----------|------|-------------|
| `POST` | `/api/blocks/:userId` | Bearer JWT | Blocage immédiat, mutuel et définitif |
| `POST` | `/api/reports` | Bearer JWT | Signaler (userId, reason, details, matchingId, block) ; 10 par 24 h |
| `GET` | `/api/reports/mine` | Bearer JWT | Mes signalements : reçu ou examiné, sans la décision |
| `GET` | `/api/reports?status=` | Admin | File de modération (`pending` ou `closed`) |
| `GET` | `/api/reports/:id/messages` | Admin | Copie des 20 derniers messages |
| `PATCH` | `/api/reports/:id` | Admin | Décider : `dismissed`, `warning`, `suspension`, `ban` |

Un compte suspendu ou fermé reçoit une erreur 403 à chaque requête. Voir [docs/moderation.md](docs/moderation.md).

### Système

| Méthode | Endpoint | Auth | Description |
|---------|----------|------|-------------|
| `GET` | `/api/health` | Non | `{ status: "OK", timestamp }` |
| `GET` | `/metrics` | `Bearer METRICS_TOKEN` | Métriques Prometheus ; fermées en production sans ce secret |

**Authentification :** header `Authorization: Bearer <token>`. Retourne 401 si absent ou expiré.

---

## Tests

### Lancer les tests

```bash
# Backend
cd backend
npm test                  # Tous les tests
npm run test:coverage     # Avec rapport HTML dans backend/coverage/

# Frontend
cd frontend
npm test
npm run test:coverage     # Rapport dans frontend/coverage/
```

### Résultats

| Projet | Tests | Couverture lignes |
|--------|-------|-------------------|
| Backend | 213/213 | **98%** |
| Frontend | 129/129 | **98%** (modules critiques) |

### Architecture des tests

**Backend** — Jest + Supertest + MongoDB Memory Server :

| Fichier | Scénarios couverts |
|---------|-------------------|
| `health.test.js` | `/api/health` retourne OK, 404 sur route inconnue |
| `auth.test.js` | Inscription, connexion, sessions et rejeu, mot de passe oublié, confirmation email, Google |
| `users.test.js` | Profil courant, onboarding |
| `security.test.js` | Limitation des requêtes, en-têtes, envoi des emails |
| `trips.test.js` | Création, droits d'accès, dates, chevauchements, suppression automatique, villes |
| `matching.test.js` | Score, conditions de compatibilité, demandes de contact, cohérence avec les voyages |
| `safety.test.js`, `moderation.test.js` | Blocage, signalement, sanctions, export et suppression du compte, anonymisation |
| `messages.test.js` | Chiffrement et rotation, droits d'accès, temps réel, doublons, limites, archivage, suppression |

Chaque suite de test démarre une base MongoDB en mémoire (`mongodb-memory-server`) pour une isolation totale — aucune donnée de test ne persiste.

**Frontend** — Jest + React Testing Library :

| Fichier | Scénarios couverts |
|---------|-------------------|
| `AuthPages.test.jsx` | Connexion et inscription : succès, erreurs, maintenance, Google |
| `Chat.test.jsx`, `socket.test.js` | Conversation, envoi et reprise après coupure, renouvellement de session |
| `GoogleSignInButton.test.jsx` | Token reçu, réponse vide, script inaccessible |
| `apiProxy.test.js` | Transmission du chemin, du corps, du statut et de l’autorisation |
| `AuthContext.test.jsx` | Initialisation, `login()`, `register()`, `logout()`, restauration de session depuis localStorage |

### Seuil CI bloquant

La pipeline échoue si la couverture descend sous **70%** sur `statements`, `branches`, `functions` ou `lines` (configuré dans `jest.config.js`).

---

## Pipeline CI/CD

### Workflows GitHub Actions

| Workflow | Déclencheur | Jobs |
|----------|-------------|------|
| `ci.yml` | Push / PR → `main`, `develop` | Lint, types, audit npm, build, tests matrix Node 20/22, e2e, accessibilité, Lighthouse |
| `docker.yml` | Push → `main` ou tag `v*.*.*` | Build & push images production vers GHCR |
| `deploy-staging.yml` | Push → `develop` | Build & push images staging vers GHCR |

### Flux CI

```
Push → lint-backend ──┐
     → lint-frontend ──┼──► test-backend  (Node 20) ──┐
                       │  ► test-backend  (Node 22) ──┼──► ci-success
                       │  ► test-frontend (Node 20) ──┤
                       └──► test-frontend (Node 22) ──┘
```

Un job en échec bloque le merge de la Pull Request.

### Gestion des secrets

Les secrets CI (tokens GHCR) sont stockés dans GitHub Secrets. Aucun secret n'est commité dans le dépôt.

---

## Production

Le déploiement passe par les blueprints `render.preprod.yaml` (branche `develop`) et `render.prod.yaml` (branche `main`). Voir [docs/render.md](docs/render.md) et [docs/deployment.md](docs/deployment.md).

`JWT_SECRET` et `MESSAGE_KEYS` sont obligatoires : le backend refuse de démarrer sans eux. Le seed est refusé hors `NODE_ENV=development|test` et hors base locale.

---

## Qualité de code

### Linting

```bash
cd backend && npm run lint        # Vérifier
cd backend && npm run lint:fix    # Corriger automatiquement

cd frontend && npm run lint
cd frontend && npm run lint:fix
```

**Règles ESLint actives :** `no-unused-vars` · `eqeqeq` · `no-var` · `prefer-const` · `no-trailing-spaces`

### Pre-commit (Husky + lint-staged)

```bash
# Installation (racine du projet)
npm install
```

Husky configure automatiquement un hook `pre-commit` qui exécute ESLint sur les fichiers stagés. Un commit est bloqué si des erreurs sont détectées.

---

## Documentation

| Document | Contenu |
|----------|---------|
| [docs/architecture.md](docs/architecture.md) | Diagrammes, stack, choix techniques justifiés |
| [docs/database.md](docs/database.md) | Schémas MongoDB, données de seed, comptes de test |
| [docs/devops.md](docs/devops.md) | Workflow Git, pipeline CI/CD, stratégie de tests, déploiement, monitoring |
| [docs/sre.md](docs/sre.md) | SLO, procédures d'incident, runbooks, métriques clés |
| [docs/retrospective.md](docs/retrospective.md) | Difficultés rencontrées, améliorations futures, leçons apprises |
| [docs/moderation.md](docs/moderation.md) | Traitement des signalements |
| [docs/api/](docs/api/) | API : collection Postman à importer et `openapi.json`, générés par `npm run docs:api` (backend) |
| [frontend/README.md](frontend/README.md) | Charte graphique, composants, captures de l'aide |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Guide de contribution, conventions |
