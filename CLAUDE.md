# Noctemyr

Table virtuelle de jeu de rôle, auto-hébergée : campagnes, cartes, jetons, fiches, temps réel. Licence AGPL-3.0-or-later.

- `backend/Noctaris/` : API .NET 10 (ASP.NET Core, EF Core, PostgreSQL, SignalR, Redis facultatif)
- `frontend/` : Vue 3 + TypeScript, Quasar 2, Pinia, Pixi.js 8, vue-i18n (FR source, EN)
- `tests/` : intégration (Node) et navigateur (Playwright)
- `docs/` : site de documentation public (VitePress, FR et EN, mêmes fichiers) ; `documents/` : notes internes

Vocabulaire : univers (`World`) › campagne › **carte** (`Map`) › **niveau** (`MapStage`) › jeton (`Token`). MJ = `GameMaster`.

## Commandes

```bash
cd backend/Noctaris && dotnet build
cd frontend && npx vue-tsc --noEmit -p tsconfig.json && npm run lint
node scripts/check-file-size.mjs        # limite de 400 lignes
node scripts/check-translations.mjs     # chaque message du serveur a son anglais
```

Lancer le projet : `CONTRIBUTING.md`. Lancer les tests : `tests/CLAUDE.md`.

L'instance de développement occupe les ports **5270** (API) et **9000** (front) : ne pas l'arrêter ni la recompiler sur place. Les tests utilisent 5099 et 9100.

## Règles absolues

- **Migrations EF : jamais écrites à la main.** Modifier l'entité et `Data/Model/`, puis donner la commande : `dotnet ef migrations add <Nom>`. Ne pas contourner un changement de schéma par du JSON ou un champ détourné : le schéma suit le domaine.
- **Une donnée réservée au MJ part au sous-groupe SignalR `:gm`**, jamais au groupe commun. Cacher côté client ne protège rien.
- **Chaque route vérifie l'accès** par `ICampaignAccessService`. Refus = 403 ; un 401 déconnecte l'utilisateur.
- **Dépendances et sons compatibles AGPL.** Pas d'AutoMapper, ni d'ImageSharp 3.2+. Sons : CC0, CC-BY avec crédit, ou générés ; jamais Pixabay ni Mixkit.
- **Jamais « D&D »** dans l'appli : c'est une marque. Dire « 5E (SRD 5.2.1) » et recopier la mention du SRD telle quelle.
- **Aucun secret ni email personnel** dans le dépôt. Secrets de développement : `dotnet user-secrets`.
- **Données générées à ne pas modifier à la main** : `spells.ts`, `creatures.ts`, `Srd5eSpells.cs`, `Srd5eCreatures.cs` et leurs `texts/*.json`.

## Organisation du code

- **Un fichier = une responsabilité.** Viser 300 lignes, **400 au plus**, vérifié par `scripts/check-file-size.mjs`.
- Les fichiers déjà trop longs sont listés dans `scripts/file-size-baseline.json` : ils ne peuvent que raccourcir. Pour y ajouter quelque chose, en sortir d'abord une partie.
- **Découper par sujet**, pas au hasard à la ligne 400 : composant enfant, composable, service, module de calcul. `partial` en C# seulement pour des méthodes courtes du même rôle (`RealtimeNotifier`).
- Un nouveau fichier va dans le dossier de son domaine ; un nouveau domaine a son dossier. Carte des dossiers : `CONTRIBUTING.md`.

## Conventions

- Code, commentaires et commits en anglais. Documentation interne et messages du serveur en français.
- Commits : Conventional Commits, un sujet par commit. Ne pousser que sur demande.
- Fins de ligne CRLF dans la copie de travail, sauf `*.sh` (LF).
- Une fonctionnalité finie = tests, page du site dans `docs/fr/` **et** `docs/en/` (captures : `docs/README.md`), doc du sujet dans `documents/architecture/`, une phrase dans `documents/roadmap.md`.
- La doc d'un système de jeu (`rules.fr.md`, `rules.en.md`) dit ce que fait sa fiche : les changer ensemble.

## Où lire la suite

Les `CLAUDE.md` des dossiers se chargent quand on y ouvre un fichier : `backend/Noctaris/`, `frontend/`, `frontend/src/pixi/`, `frontend/src/game-systems/`, `tests/`. Pour préparer un plan sans ouvrir de fichier, les lire d'abord.

| Avant de toucher à… | Lire |
|---|---|
| Serveur, cache, médias, export de cartes | `documents/architecture/serveur.md` |
| Droits, membres, comptes, premier lancement | `documents/architecture/comptes-et-acces.md` |
| Hub, événements, pings, curseurs, règle | `documents/architecture/temps-reel.md` |
| Entités, fiches, personnages partagés, inventaire, migrations | `documents/architecture/modele-donnees.md` |
| Front en général, traductions | `documents/architecture/frontend.md`, `documents/guide-i18n.md` |
| Fenêtres, styles, pages | `documents/architecture/fenetres-et-design.md`, `documents/design/direction-le-seuil.md` |
| Carte, vision, brouillard, murs, portails | `documents/architecture/carte-et-vision.md` |
| Météo, toits, nuages, jour / nuit, lumières | `documents/architecture/meteo-et-lumieres.md` |
| Musique, sons, voix | `documents/architecture/audio-et-voix.md` |
| Jetons, combat, rencontres, états, Boss | `documents/architecture/jetons-et-combat.md` |
| Systèmes de jeu | `documents/architecture/systemes-de-jeu.md`, `documents/game-systeme/` |
| Partie sur téléphone | `documents/architecture/compagnon.md` |
| Mode démo (table par visiteur) | `documents/architecture/demo.md` |
| Docker, publication d'images | `documents/architecture/infra.md`, `docs/fr/host/` |
| Site de documentation, captures, campagne d'exemple | `docs/README.md` |

Ce qui reste à faire : `documents/roadmap.md`.

Ce fichier reste sous 200 lignes : seulement ce qui sert à chaque session. Un détail va dans le `CLAUDE.md` du dossier ou dans `documents/architecture/`.
