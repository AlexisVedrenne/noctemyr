# Noctemyr

**Une table virtuelle (VTT) auto-hébergée pour le jeu de rôle.**
Cartes interactives avec murs, lumières dynamiques, brouillard de guerre, météo et jour / nuit, jeu en temps réel pour le MJ et les joueurs, gestion des campagnes et des univers, et un compagnon mobile.

[English](README.md) · [Licence : AGPL-3.0](LICENSE) · [Contribuer](CONTRIBUTING.md) · [Sécurité](SECURITY.md)

> **État :** projet jeune, en développement actif. Les interfaces et les données peuvent encore changer d'une version à l'autre : voir le [journal des versions](CHANGELOG.md) (en anglais).

[![Noctemyr en mouvement : la nuit tombe sur une auberge, une porte s'ouvre et révèle la pièce, un combat commence](docs/public/film/noctemyr-fr-loop.webp)](https://demo.noctemyr.com)

<sub>Cartes de [Dyson Logos](https://dysonlogos.blog/). Portraits : voir les [crédits](https://noctemyr.com/fr/play/credits).</sub>

**[Essayer dans le navigateur](https://demo.noctemyr.com)** : une table à vous pendant trois heures, sans compte ni installation.

**Site et documentation : [noctemyr.com](https://noctemyr.com/fr/)** — [jouer](https://noctemyr.com/fr/play/) · [mener une partie](https://noctemyr.com/fr/gm/) · [héberger](https://noctemyr.com/fr/host/) · [contribuer](https://noctemyr.com/fr/dev/)

**Ce qui arrive ensuite : la [roadmap](https://noctemyr.com/fr/roadmap).** Vos idées sont les bienvenues dans les [discussions](https://github.com/AlexisVedrenne/noctemyr/discussions/categories/ideas).

---

## Fonctionnalités

**La table**
- Cartes en niveaux superposés, grille, déplacement / zoom, jetons qui glissent
- Murs (plein, invisible, porte, fenêtre), portes et fenêtres verrouillables, sons de porte
- Ligne de vue et brouillard de guerre avec exploration gardée, coupés par les murs
- Lumières dynamiques des jetons et lumières posées, 12 animations (torche, feu, bougie, pulsation, magie, ondes, gyrophare…) avec vitesse et force
- Cycle jour / nuit, ciel qui change au fil des heures
- Météo (pluie, orage avec éclairs, neige, blizzard, sable, brouillard, cendre, feuilles…) avec fondus, direction du vent et son ; ombres de nuages ; toits qui abritent de la météo
- Vision par jeton (portée, angle, vision dans le noir, perception aveugle, vision véritable)
- Règle et dessin éphémère, partagés en direct
- Pings (appui long, alerte, « Regardez ici » qui centre tous les écrans), curseurs en direct de tous les membres
- Qui parle : un anneau autour du jeton de celui qui parle (détection de la voix ou appuyer pour parler ; le son ne quitte jamais le navigateur)

**Le jeu**
- Combat : initiative tirée par le serveur, ordre à glisser, dégâts / soins, PV masqués, barres de Boss
- Chat avec dés (`/r`), jets secrets (`/sr`) et chuchotements
- Fiches par système de jeu, fiches et inventaires par jeton, don d'objets
- Notes des joueurs sur les personnages (privées ou partagées)
- Rencontres invoquées en formation sur la grille
- États des jetons avec auras et animations
- Journal de session, épingles, playlists et son d'ambiance
- Compagnon mobile : la partie sans la carte, pour téléphone (fiche, dés, combat, chat)

**Campagnes et univers**
- Univers → campagnes → cartes → niveaux → jetons
- Lore, chronologie, personnages partagés entre les campagnes d'un univers
- Invitations, rôles, couleurs et pronoms des joueurs
- Médiathèque avec dossiers et bibliothèque de ressources réutilisables
- Export / import de cartes (ZIP)

**Systèmes de jeu**
- Systèmes ajoutables (`IGameSystem` côté serveur + adaptateur et fiche côté client)
- Fournis : D20 Express, Vestigia, Les Cendres (systèmes maison), un système générique réglé par le MJ, et 5E (SRD 5.2.1, compatible avec la cinquième édition ; voir `NOTICE.md`)

**Interface**
- Français et anglais
- Installable (PWA)

---

## Technique

| Couche | Technologie |
|--------|-------------|
| Serveur | .NET 10, ASP.NET Core, Entity Framework Core 10, PostgreSQL (Npgsql) |
| Temps réel | SignalR |
| Client | Vue 3, TypeScript, Quasar 2, Pinia, Pixi.js 8 |
| Cache (facultatif) | Redis |
| Déploiement | Docker Compose (images prêtes), Caddy pour le HTTPS |
| Tests | Suites d'intégration Node (API + SignalR), Playwright de bout en bout |

---

## Auto-hébergement (Docker)

Prérequis : Git, et Docker avec Compose (Docker Desktop sous Windows / macOS). Rien à remplir pour essayer.

```bash
git clone https://github.com/AlexisVedrenne/noctemyr.git
cd noctemyr
# Images prêtes :
docker compose up -d
# Ou, à la place, compilées depuis les sources (quelques minutes) :
docker compose -f docker-compose.yml -f docker-compose.build.yml up -d --build
```

Ouvrez **http://localhost:8080**. Une seule adresse sert tout (le conteneur web relaie `/api` et le temps réel vers l'API).

### Premier lancement

Tant que l'instance n'a aucun compte, l'appli affiche la page **Premier lancement**, où l'on crée le compte administrateur avec un **jeton de premier lancement** (personne d'autre ne peut prendre une instance neuve) :

```bash
docker compose logs api | grep setup            # dans PowerShell : | Select-String setup
# No account yet. Create the administrator at http://localhost:8080/#/setup?token=...
```

Ouvrez ce lien. Le jeton est tiré au hasard à chaque démarrage tant qu'aucun compte n'existe. L'inscription se fait ensuite sur invitation, ou librement si vous l'activez (page Administration).

### En ligne avec un nom de domaine

Faites pointer un domaine vers la machine, ouvrez les ports 80 et 443, et mettez dans un fichier `.env` à côté de `docker-compose.yml` :

```ini
DOMAIN=jdr.exemple.fr
COMPOSE_PROFILES=https
POSTGRES_PASSWORD=un-long-mot-de-passe-aleatoire
```

`docker compose up -d` : Caddy obtient et renouvelle le certificat HTTPS. Le HTTPS est nécessaire pour jouer par internet : les navigateurs n'autorisent le micro que sur une adresse sûre (et `localhost`).

Tous les réglages (port, mail, cache Redis, version) sont décrits dans [`.env.example`](.env.example). Guide complet : [noctemyr.com/fr/host](https://noctemyr.com/fr/host/) (sauvegardes, derrière votre propre proxy, mises à jour).

### Mettre à jour

```bash
docker compose pull && docker compose up -d          # images prêtes
git pull && docker compose -f docker-compose.yml -f docker-compose.build.yml up -d --build   # depuis les sources
```

Les migrations de la base s'appliquent toutes seules au démarrage.

---

## Développement

Voir [CONTRIBUTING.md](CONTRIBUTING.md) pour lancer le serveur et le client en local et lancer les tests.

```
backend/Noctaris/   API .NET (contrôleurs, services, dépôts, entités, hub SignalR, migrations)
frontend/src/       Application Vue (pages, composants, stores Pinia, composables, couches Pixi, systèmes de jeu, i18n)
tests/integration/  Suites d'intégration API + SignalR
tests/e2e/          Tests navigateur Playwright
documents/          Notes de conception, feuille de route, guides
```

---

## Usage de l'IA

Noctemyr est développé avec l'aide d'un assistant de code IA (Claude) ; les commits écrits avec lui l'indiquent. Chaque modification est relue et couverte par les suites de tests d'intégration et de bout en bout.
Aucun générateur d'images, de musique ou de voix n'a été utilisé. Les décors de l'appli, l'emblème de la lune, les logos des systèmes de jeu et les sons synthétisés sont du **code**, écrit avec l'assistant comme le reste ; il a aussi aidé à rédiger les pages de règles et leurs traductions. Les systèmes de jeu maison ont été inventés par l'auteur. Les cartes, les portraits, les polices et les sons enregistrés sont l'œuvre de personnes créditées ([NOTICE.md](NOTICE.md)). Règles pour les contributions faites avec l'IA : [CONTRIBUTING.md](CONTRIBUTING.md#use-of-ai).

---

## Licence

Noctemyr est un logiciel libre, sous [GNU Affero General Public License v3.0 ou ultérieure](LICENSE).
Si vous faites tourner une version modifiée comme service en ligne, vous devez en proposer le code source à ses utilisateurs.
Composants tiers et leurs licences : [NOTICE.md](NOTICE.md).
