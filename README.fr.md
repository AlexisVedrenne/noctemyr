# Noctaris

**Une table virtuelle (VTT) auto-hébergée pour le jeu de rôle.**
Cartes interactives avec murs, lumières dynamiques, brouillard de guerre, météo et jour / nuit, jeu en temps réel pour le MJ et les joueurs, gestion des campagnes et des univers, et un compagnon mobile.

[English](README.md) · [Licence : AGPL-3.0](LICENSE) · [Contribuer](CONTRIBUTING.md) · [Sécurité](SECURITY.md)

> **État :** en développement actif, pas encore de version publiée. Les interfaces et les données peuvent encore changer d'une version à l'autre.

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
- Fournis : Simple JDR, Vestigia, Les Cendres (systèmes maison), un système générique réglé par le MJ, et 5E (SRD 5.2.1, compatible avec la cinquième édition ; voir `NOTICE.md`)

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
| Déploiement | Docker Compose, Traefik + Let's Encrypt |
| Tests | Suites d'intégration Node (API + SignalR), Playwright de bout en bout |

---

## Démarrage rapide (Docker)

Prérequis : Docker avec Compose, Git.

```bash
git clone https://github.com/AlexisVedrenne/noctaris.git
cd noctaris
cp .env.example .env.local-docker      # remplir les valeurs
docker compose -f docker-compose.yml -f docker-compose.local.yml --env-file .env.local-docker up -d --build
```

Sous Windows, `.\scripts\start-local.ps1 -Build` fait la même chose (et crée `.env.local-docker` au premier lancement).

| Service | Adresse |
|---------|---------|
| Application | http://localhost:3000 |
| API | http://localhost:8080/api |

### Premier lancement

Tant que l'instance n'a aucun compte, l'application affiche la page **« Premier lancement »**, où l'on crée le compte administrateur. Elle demande un **jeton de premier lancement**, pour que personne d'autre ne puisse s'approprier une instance neuve :

```bash
docker compose -f docker-compose.yml -f docker-compose.local.yml logs api | grep "setup?token"
# No account yet. Create the administrator at http://localhost:3000/#/setup?token=...
```

Ouvrir ce lien (le jeton est déjà rempli). Le jeton est aléatoire, tiré à chaque démarrage tant qu'aucun compte n'existe, et ne sert qu'une fois. Pour le choisir soi-même (scripts) : `BOOTSTRAP_TOKEN` dans le fichier d'environnement.

L'inscription se fait sur invitation : l'administrateur invite les autres depuis la page Administration.

### Production

Copier `.env.example` en `.env`, le remplir, puis lancer `scripts/deploy-prod.sh --bootstrap` sur un serveur Linux (il affiche le lien du premier lancement). Traefik sert l'application en HTTPS (certificats Let's Encrypt). Les migrations de la base s'appliquent au démarrage.

HTTPS est obligatoire en production : les navigateurs n'autorisent le micro (qui parle) que sur une origine sécurisée.

Guide complet : [documents/docker/deploiement-docker.md](documents/docker/deploiement-docker.md).

### Configuration

| Variable | Rôle |
|----------|------|
| `DOMAIN` | Domaine de base, ex. `noctaris.example.com` |
| `ACME_EMAIL` | Email des avis Let's Encrypt |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | Base de données |
| `JWT_KEY` | Secret long et aléatoire, ex. `openssl rand -base64 64` |
| `BOOTSTRAP_TOKEN` | Jeton de premier lancement facultatif ; vide = aléatoire, écrit dans les journaux de l'API |
| `SMTP_*` | Serveur mail des invitations et réinitialisations de mot de passe |

### Mise à jour

```bash
git pull
docker compose up -d --build
```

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

Noctaris est développé avec l'aide d'un assistant de code IA (Claude) ; les commits écrits avec lui l'indiquent. Chaque modification est relue et couverte par les suites de tests d'intégration et de bout en bout lancées en CI.
Le produit ne contient **aucune image, illustration ni texte de jeu générés par IA**. Règles pour les contributions faites avec l'IA : [CONTRIBUTING.md](CONTRIBUTING.md#use-of-ai).

---

## Licence

Noctaris est un logiciel libre, sous [GNU Affero General Public License v3.0 ou ultérieure](LICENSE).
Si vous faites tourner une version modifiée comme service en ligne, vous devez en proposer le code source à ses utilisateurs.
Composants tiers et leurs licences : [NOTICE.md](NOTICE.md).
