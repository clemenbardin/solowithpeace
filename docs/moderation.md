# Guide de modération

## Accéder à la modération

La page `/admin/moderation` est réservée au rôle `Admin`. Pour donner ce rôle à un compte existant dont l'adresse est confirmée :

```bash
cd backend && npm run make-admin -- adresse@exemple.fr
```

## Traiter un signalement

1. Commencez par les signalements marqués « Prioritaire » : menaces, harcèlement, mineurs.
2. Lisez le motif, les précisions et les antécédents.
3. Ouvrez les messages seulement si c'est nécessaire. Chaque lecture est notée dans les logs.
4. Choisissez une décision. Elle ne peut pas être annulée depuis l'interface.

Objectif : une réponse sous 12 heures (CDC §19).

| Décision | Effet |
|----------|-------|
| Classer sans suite | Aucun |
| Avertir | Email à la personne signalée |
| Suspendre 7 jours | Déconnexion immédiate, connexion refusée, profil retiré des suggestions |
| Fermer le compte | Idem, sans limite de durée, et demandes en attente supprimées |

L'auteur est prévenu que son signalement a été examiné, sans connaître la décision. La personne signalée ne sait pas qui l'a signalée.

## Repères de décision

Proposition à valider par l'équipe.

| Situation | Premier cas | Récidive |
|-----------|-------------|----------|
| Propos déplacés | Avertir | Suspendre |
| Harcèlement, menaces | Suspendre ou fermer | Fermer |
| Faux profil, arnaque | Fermer | — |
| Personne mineure | Fermer | — |

En cas de menace sérieuse ou de danger pour un mineur, prévenez aussi les autorités et ne supprimez rien.

## Données

- Un signalement garde une copie chiffrée des 20 derniers messages. Elle reste lisible même si le voyage est supprimé.
- Après 12 mois, il ne reste que le motif et la décision.
- Si l'une des deux personnes supprime son compte, son identité et ses messages sont retirés du signalement. Si c'est la personne signalée, le signalement est clos.
- Après une rotation de `MESSAGE_KEYS`, gardez l'ancienne clé 12 mois pour pouvoir relire ces copies.
