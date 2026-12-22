# Déploiement Render

## Services en production

| Service | URL | Source |
|---------|-----|--------|
| Frontend (Next.js) | https://swp-frontend-w4y3.onrender.com | `frontend/Dockerfile` |
| Backend (Express) | https://swp-backend-ohy0.onrender.com | `backend/Dockerfile` |
| Base de données | MongoDB Atlas | Variable `MONGO_URI` |

---

## Variables d'environnement à configurer

### Backend (`swp-backend`)

| Variable | Valeur |
|----------|--------|
| `NODE_ENV` | `production` |
| `PORT` | `5000` |
| `MONGO_URI` | URI MongoDB Atlas |
| `JWT_SECRET` | Clé secrète aléatoire |
| `MESSAGE_KEYS` | Clé de chiffrement des messages (`openssl rand -base64 32`), à sauvegarder |
| `PROXY_SECRET` | Clé secrète aléatoire, **identique** à celle du frontend |
| `APP_URL` | URL publique du frontend, sans `/` final (liens des emails, origine autorisée pour la messagerie) |
| `SMTP_URL` | `smtps://user:pass@hote:465` — sans elle, aucun email ne part |
| `MAIL_FROM` | Expéditeur, ex. `SoloWithPeace <no-reply@domaine>` |
| `GOOGLE_CLIENT_ID` | Client OAuth Google (facultatif) |

### Frontend (`swp-frontend`)

| Variable | Valeur |
|----------|--------|
| `NODE_ENV` | `production` |
| `BACKEND_URL` | `https://swp-backend-ohy0.onrender.com` |
| `NEXT_PUBLIC_API_URL` | Même URL : adresse de la messagerie, lue **au build** (redéployer après un changement) |
| `PROXY_SECRET` | Identique à celle du backend |
| `CLIENT_IP_HEADER` | `cf-connecting-ip` |

> Sans `PROXY_SECRET` ou si `CLIENT_IP_HEADER` est absent des requêtes, tous les visiteurs partagent la même limite (10 connexions par minute pour tout le site). À vérifier au premier déploiement.

> `BACKEND_URL` est lue **au runtime** par le proxy — pas besoin de redéployer si l'URL du backend change.

---

## Proxy frontend → backend

Sauf la messagerie (Socket.IO, voir [architecture.md](architecture.md#messagerie-temps-réel)), le navigateur ne contacte jamais le backend directement. Toutes les requêtes `/api/*` passent par une route Next.js côté serveur :

```
Navigateur → /api/trips
  → Next.js route handler (frontend/app/api/[...path]/route.ts)
  → lit process.env.BACKEND_URL au moment de la requête
  → https://swp-backend-ohy0.onrender.com/api/trips
  → réponse renvoyée au navigateur
```

**Pourquoi ce design :**
- L'URL de l'API n'est pas figée au build — on peut la changer sans rebuilder (contrairement à celle de la messagerie)
- Aucun CORS sur l'API ; la messagerie n'autorise que `APP_URL`
- Fonctionne identiquement en local (`BACKEND_URL=http://backend:5000`) et en production

---

## Initialisation de la base (première mise en production)

```bash
cd backend
npm run migrate
```

`migrate` crée les index et les feature flags, sans aucun compte. **Ne jamais lancer le seed en production** : il crée des comptes aux mots de passe connus (dont `admin@admin.com`) et `--reset` vide la base. Il est refusé hors `NODE_ENV=development|test` et hors base locale.

Si le seed a déjà été lancé en production, supprimer ces comptes de démonstration.

---

## Limites du plan gratuit Render

- Les services **s'endorment après 15 minutes** d'inactivité
- La première requête après le sommeil prend ~20–30 secondes (cold start)
- Passer en plan payant pour éliminer ce délai en production réelle
