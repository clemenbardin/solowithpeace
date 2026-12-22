# Architecture — SoloWithPeace

## Vue d'ensemble

SoloWithPeace est une application web de mise en relation de voyageurs solos, suivant une architecture **client-serveur découplée** avec une API REST et une stack de monitoring SRE complète.

---

## Diagramme applicatif

```
┌────────────────────────────────────────────────────────────────────┐
│                       Navigateur utilisateur                       │
└───────────────────────────────┬────────────────────────────────────┘
                                │ HTTP :3000
┌───────────────────────────────▼────────────────────────────────────┐
│  FRONTEND  —  Next.js 16 (App Router, TypeScript)                  │
│                                                                    │
│   app/page.tsx          → Page d'accueil (présentation)            │
│   app/login/            → Authentification                         │
│   app/register/         → Inscription                              │
│   app/dashboard/        → Espace utilisateur                       │
│   context/AuthContext   → Session (token en mémoire)               │
│   app/api/[...path]/    → Proxy runtime /api/* → BACKEND_URL       │
└───────────────────────────────┬────────────────────────────────────┘
                                │ HTTP proxy /api/*  (solo-network)
┌───────────────────────────────▼────────────────────────────────────┐
│  BACKEND  —  Express 5 (Node.js 24, CommonJS)                      │
│                                                                    │
│   GET  /api/health              → Health check                     │
│   GET  /metrics                 → Métriques Prometheus             │
│   POST /api/auth/register|login → Authentification JWT             │
│   GET  /api/users/me            → Profil (Bearer token)            │
│   /api/trips                    → Mes voyages (JWT)                │
│   /api/matchings                → Demandes de contact (JWT)        │
│   /socket.io                    → Messagerie (direct, sans proxy)  │
│                                                                    │
│   middleware/metrics.js  → prom-client (Golden Signals + métier)   │
└─────────────────────┬──────────────────────────────────────────────┘
                      │ Mongoose ODM
┌─────────────────────▼──────────────────────────────────────────────┐
│  BASE DE DONNÉES  —  MongoDB 7 (Atlas cloud)                       │
│                                                                    │
│   Collection users        → Comptes utilisateurs                   │
│   Collection trips        → Voyages personnels                     │
│   Collection matchings    → Demandes de contact                    │
│   Collection conversations → Messages chiffrés                     │
└────────────────────────────────────────────────────────────────────┘
```

---

## Diagramme infrastructure (Docker)

```
┌────────────────────────────────────────────────────────────────────┐
│  solo-network  (Docker bridge)                                     │
│                                                                    │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────────┐ │
│  │ solo-frontend│  │ solo-backend │  │ solo-mongo               │ │
│  │ :3000        │  │ :5000        │  │ :27017 (interne)         │ │
│  │ Next.js      │  │ Express 5    │  │ MongoDB 7                │ │
│  │ node:24-alp  │  │ node:24-alp  │  │ mongo:7                  │ │
│  └──────────────┘  └──────┬───────┘  └──────────────────────────┘ │
│                           │ /metrics (scrape interne)              │
│  ┌──────────────┐  ┌──────▼───────┐  ┌──────────────────────────┐ │
│  │ solo-grafana │  │solo-prometheus│  │ solo-alertmanager        │ │
│  │ :3001        │  │ :9090        │  │ :9093                    │ │
│  │ Grafana 10.4 │◄─┤ Prom 2.51    ├─►│ Alertmgr 0.27           │ │
│  └──────────────┘  └──────────────┘  └──────────────────────────┘ │
│                                                                    │
│  ┌──────────────┐  ┌──────────────┐                               │
│  │solo-cadvisor │  │  solo-loki   │◄── solo-promtail              │
│  │ :8080        │  │ :3100        │    (agent logs Docker)        │
│  │ cAdvisor     │  │ Loki         │                               │
│  └──────────────┘  └──────────────┘                               │
└────────────────────────────────────────────────────────────────────┘
```

### Volumes Docker

| Volume | Contenu | Service |
|--------|---------|---------|
| `mongo_data` | Données MongoDB | solo-mongo |
| `backend_node_modules` | Dépendances backend (cache) | solo-backend |
| `frontend_node_modules` | Dépendances frontend (cache) | solo-frontend |
| `frontend_next` | Cache de build Next.js | solo-frontend |
| `prometheus_data` | Métriques (rétention 30j) | solo-prometheus |
| `grafana_data` | Dashboards, utilisateurs, sessions | solo-grafana |

---

## Ports exposés

| Port | Service | Accès | Usage |
|------|---------|-------|-------|
| 3000 | Frontend Next.js | Public | Interface utilisateur |
| 5000 | Backend Express | Public | API REST (via proxy frontend), messagerie (direct) |
| 9090 | Prometheus | Dev/Ops | Requêtage PromQL |
| 3001 | Grafana | Dev/Ops | Dashboards monitoring |
| 9093 | Alertmanager | Dev/Ops | Gestion alertes |
| 9100 | Node Exporter | Dev/Ops | Métriques hôte |
| 3100 | Loki | Interne | Collecte logs |
| 27017 | MongoDB | Interne Docker | Base de données |

En production (`docker-compose.prod.yml`), seuls les ports 3000 et 5000 sont exposés publiquement.

---

## Flux d'authentification

```
1. POST /api/auth/login { email, password }
   ← 200 { token, user } + cookie HttpOnly swp_refresh

2. Le navigateur garde le token d'accès (15 min) en mémoire, jamais dans localStorage

3. Token expiré ou page rechargée → POST /api/auth/refresh (cookie)
   ← 200 { token, user } + nouveau cookie ; l'ancien ne sert plus

4. POST /api/auth/logout → session supprimée en base
```

**Sécurité :**
- Mots de passe hashés avec bcryptjs (12 rounds)
- Token d'accès : JWT HS256 signé avec `JWT_SECRET`
- Token de session : 256 bits aléatoires, 7 jours, haché en base (`refreshtokens`). Un ancien token rejoué après 10 s ferme la session
- Changement de mot de passe : toutes les sessions sont fermées
- Google n'est lié à un compte existant que pour Gmail et Workspace ; si l'email n'était pas confirmé, le mot de passe est retiré
- Entrées validées par Zod (auth et profil), en-têtes Helmet, CSP côté frontend
- Limites par IP : 100 requêtes/min, 10/min sur les routes qui reçoivent un identifiant ou un secret

---

## Messagerie temps réel

Le navigateur se connecte directement au backend (`/socket.io`, WebSocket avec repli HTTP) : le proxy Next.js ne relaie pas les WebSockets. Seule l'origine `APP_URL` est autorisée, et l'authentification utilise le token d'accès (`auth.token`), jamais le cookie. À l'expiration du token, le serveur coupe ; le navigateur renouvelle sa session et se reconnecte.

| Événement | Sens | Contenu |
|-----------|------|---------|
| `message` | client → serveur | `{ matchingId, text, clientId }` → `{ ok, message }` ou `{ ok: false, code, message }` |
| `typing`, `read` | client → serveur | `{ matchingId }` |
| `message` | serveur → client | `{ matchingId, message: { id, senderId, text, createdAt, readAt } }` |
| `typing` | serveur → client | `{ matchingId }` |
| `read` | serveur → client | `{ matchingId, readAt }` |

- Une salle par membre plutôt que par conversation : le droit d'accès est relu en base à chaque événement, il n'y a pas d'abonnement à révoquer.
- Limites par membre : 30 messages, 60 `typing` et 120 `read` par minute ; 10 connexions simultanées ; 1 000 caractères par message.
- À chaque reconnexion, le navigateur recharge la dernière page pour rattraper les messages manqués.
- Un destinataire non connecté reçoit un email, sans le contenu du message, un seul tant qu'il n'a pas lu.
- Les salles et les limites sont en mémoire : au-delà d'une instance du backend, il faudra un adaptateur Redis.

---

## Flux de monitoring

```
1. Chaque requête HTTP → middleware metrics.js (prom-client)
   → Histogramme latence, compteur requêtes, compteur erreurs 5xx

2. Prometheus scrape → backend:5000/metrics toutes les 15s
   → Stockage local (rétention 30 jours)
   → Évaluation des règles d'alerte toutes les 15s

3. Seuil franchi → Alertmanager
   → Groupement, déduplication
   → Notification email jordan.jimenez@eslc.fr

4. Grafana → interroge Prometheus (datasource auto-provisionné)
   → 3 dashboards : Golden Signals, Métier, SLO

5. Promtail → collecte logs JSON backend (via Docker socket)
   → Loki (indexation par labels)
   → Grafana Explore (requêtage LogQL)
```

---

## Stack technique complète

### Frontend

| Technologie | Version | Rôle |
|-------------|---------|------|
| Next.js | 16.2.1 | Framework React (App Router, SSR, proxy API) |
| React | 19.2.4 | Librairie UI |
| TypeScript | 5 | Typage statique |
| Tailwind CSS | 4 | Styling utilitaire |
| Axios | 1.13 | Client HTTP pour les appels API |
| Jest + RTL | 29 / 16 | Tests unitaires composants |

### Backend

| Technologie | Version | Rôle |
|-------------|---------|------|
| Node.js | 24-alpine | Runtime JavaScript |
| Express | 5.2.1 | Framework web HTTP |
| Mongoose | 8.0 | ODM MongoDB |
| jsonwebtoken | 9.0 | Génération/validation tokens JWT |
| bcryptjs | 3.0 | Hashage mots de passe |
| cors | 2.8 | Middleware CORS |
| dotenv | 17.3 | Chargement variables .env |
| prom-client | 15.1 | Exposition métriques Prometheus |
| Winston | 3.14 | Logging structuré JSON |
| Jest + Supertest | 29 / 7 | Tests unitaires API |

### Monitoring

| Technologie | Version | Rôle |
|-------------|---------|------|
| Prometheus | 2.51.2 | Collecte et stockage métriques |
| Grafana | 10.4.2 | Visualisation dashboards |
| Alertmanager | 0.27.0 | Gestion et routage alertes |
| Node Exporter | 1.7.0 | Métriques système hôte |
| Loki | 2.9.5 | Agrégation et indexation logs |
| Promtail | 2.9.5 | Agent collecte logs Docker |

### Infrastructure

| Technologie | Version | Rôle |
|-------------|---------|------|
| Docker | — | Conteneurisation |
| Docker Compose | — | Orchestration locale |
| GitHub Actions | — | CI/CD (lint, tests, build, push) |
| GHCR | — | Registry images Docker |
| MongoDB Atlas | 7 | Base de données cloud |

---

## Choix techniques justifiés

### MongoDB (vs PostgreSQL)

MongoDB a été choisi pour sa **flexibilité de schéma**, adaptée à un prototype évoluant rapidement. Les entités métier (voyages, activités) ont des attributs variables selon le contexte. Mongoose apporte la validation de schéma sans rigidité relationnelle.

### Express 5 (vs Fastify, Nest.js)

Express est le framework Node.js le plus répandu, avec le plus grand écosystème de middlewares. La v5 apporte la gestion native des erreurs async sans try/catch explicite. Fastify aurait été plus performant, mais Express suffisait pour le volume de requêtes attendu et était plus familier à l'équipe.

### Next.js App Router (vs Pages Router)

Le projet utilise Next.js 16 avec l'App Router pour bénéficier du **server-side rendering** et de la colocation des composants. Une route API catch-all (`app/api/[...path]/route.ts`) proxifie les appels vers le backend au runtime, évitant les problèmes CORS et les dépendances de build.

### Dockerfiles multi-stage

Chaque Dockerfile possède un stage `development` (nodemon, toutes les devDependencies) et un stage `production` (image minimale, utilisateur non-root, pas de devDependencies). Cela réduit la taille des images de production de ~400MB à ~120MB et minimise la surface d'attaque.

### prom-client pour les métriques

`prom-client` est la librairie officielle Prometheus pour Node.js. Elle expose nativement les métriques Node.js (`collectDefaultMetrics`) et permet d'ajouter des métriques custom. L'endpoint `/metrics` (hors `/api/`) est scrapeé par Prometheus toutes les 15 secondes.

### Loki + Promtail pour les logs

Loki centralise les logs structurés JSON émis par Winston. Contrairement à Elasticsearch, Loki n'indexe que les labels (container, level, route), ce qui le rend léger. Promtail collecte automatiquement les logs des containers Docker via le socket Unix.

### Alertes symptôme-based

Les 5 alertes sont définies sur des **symptômes utilisateur** (taux d'erreur élevé, latence dégradée, service injoignable) plutôt que sur des causes (processus CPU, I/O disque). Cette approche SRE réduit les faux positifs et garantit que chaque alerte correspond à un impact réel.
