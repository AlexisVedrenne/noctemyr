# API REST

L'API que l'appli utilise. Elle n'est pas encore figée : elle peut changer d'une version à l'autre tant que Noctemyr est en `0.x`.

En développement, **Swagger** liste toutes les routes et permet de les essayer : `http://localhost:5270/swagger`.

## Se connecter

```bash
curl -X POST http://localhost:8080/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"pseudo":"morgan","password":"…"}'
```

La réponse contient `token` et `user`. Envoyez ensuite le jeton à chaque demande :

```
Authorization: Bearer <token>
```

Il dure 8 heures. La connexion est limitée à 5 essais par minute et par adresse.

## Principes

- JSON dans les deux sens, dates en UTC (ISO 8601).
- `Accept-Language: en` pour des messages en anglais ; en français sinon.
- `X-Client-Id` : un identifiant de votre choix. Il revient dans les événements temps réel, pour reconnaître les vôtres.
- Une erreur renvoie `{ "message": "…" }`.

| Code | Sens |
|---|---|
| 400 | Demande invalide |
| 401 | Jeton absent, expiré, ou compte désactivé |
| 403 | Vous n'y avez pas droit |
| 404 | Introuvable |
| 409 | Déjà pris, ou en conflit |
| 413 | Plus assez d'espace sur le compte |
| 429 | Trop de demandes |
| 507 | Disque du serveur presque plein |

## Les routes principales

| Préfixe | Contenu |
|---|---|
| `/api/auth` | Connexion, inscription, invitations, mot de passe |
| `/api/user` | Votre profil |
| `/api/world` | Univers ; `/lore`, `/timeline` et `/characters` en dessous |
| `/api/campaign` | Campagnes, membres, invitations, réglages, statut |
| `/api/campaign/{id}/combat` | Combat |
| `/api/campaign/{id}/encounter-templates` | Rencontres |
| `/api/campaign/{id}/maps` | Export et import de cartes |
| `/api/map` | Cartes et niveaux ; murs, toits, lumières, portails, heure, météo |
| `/api/character` | Personnages, fiches, inventaire, notes, partage |
| `/api/token` | Jetons et leurs états |
| `/api/chat`, `/api/journal`, `/api/mappin`, `/api/playlist` | Chat, journal, épingles, musique |
| `/api/media`, `/api/storage` | Fichiers, dossiers, espace utilisé |
| `/api/gamesystems` | Systèmes proposés par l'instance |
| `/api/admin` | Comptes, réglages, espace de l'instance |
| `/api/health` | Le serveur répond-il ? Sans connexion |

Exemple : poser une lumière.

```bash
curl -X POST http://localhost:8080/api/map/stage/<id>/lights \
  -H "Authorization: Bearer <token>" -H "Content-Type: application/json" \
  -d '{"positionX":665,"positionY":400,"colorHex":"#ff8a2b","rangeMeters":9,"animation":"fire"}'
```

Les positions sont en pixels de l'image de la carte.
