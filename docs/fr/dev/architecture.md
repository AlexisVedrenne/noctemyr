# Architecture

## Vue d'ensemble

```
Navigateur                          Serveur
┌─────────────────────────┐         ┌────────────────────────┐
│ Vue 3 + Quasar          │  REST   │ ASP.NET Core (.NET 10) │
│  ├─ stores Pinia        │ ──────► │  ├─ contrôleurs        │
│  ├─ Pixi.js : la carte  │         │  ├─ services           │
│  └─ systèmes de jeu     │ SignalR │  ├─ dépôts             │
│                         │ ◄─────► │  └─ hub temps réel     │
└─────────────────────────┘         └───────────┬────────────┘
                                    PostgreSQL ─┤
                          Redis (facultatif) ───┤
                       fichiers sur le disque ──┘
```

- Une action part en **REST**. Le serveur vérifie les droits, enregistre, puis **diffuse** le changement aux autres par SignalR.
- Ce qui n'est pas enregistré (pings, curseurs, règle, « qui parle ») passe directement par SignalR.
- Le dessin de la carte, la vision et le brouillard sont calculés dans le navigateur, sur la carte graphique.

En production, un conteneur nginx sert le front et relaie `/api` : une seule adresse, donc pas de réglage CORS.

## Le dépôt

| Dossier | Contenu |
|---|---|
| `backend/Noctaris/` | L'API |
| `frontend/src/` | L'appli Vue |
| `tests/integration/` | Tests de l'API et de SignalR, en Node |
| `tests/e2e/` | Tests navigateur, avec Playwright |
| `docs/` | Ce site |
| `documents/` | Notes de conception et journal du projet, en français |
| `scripts/` | Vérifications et publication |

## Le vocabulaire du code

| Dans l'appli | Dans le code |
|---|---|
| Univers | `World` |
| Campagne | `Campaign` |
| Carte | `Map` |
| Niveau | `MapStage`, souvent *stage* |
| Jeton | `Token` |
| MJ | `GameMaster` |

## Choix structurants

- **Le serveur décide** : droits, initiative et dés. Le client ne fait qu'afficher et demander.
- **Un secret n'est pas envoyé**, plutôt que caché à l'écran. Voir [Le temps réel](/fr/dev/realtime).
- **Un système de jeu est un module**. Le reste de l'appli n'en connaît aucun par son nom.
- **La fiche est un JSON** dont seul le système connaît la forme ; tout le reste suit un schéma relationnel.
- **Une seule instance d'API**. Le cache Redis est facultatif, et l'appli marche sans lui.
