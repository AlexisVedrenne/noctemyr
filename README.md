# Noctaris

Table virtuelle (VTT) homemade pour jeux de rôle. Gestion de campagnes, cartes interactives, tokens, brouillard de guerre, lumières dynamiques et temps réel multi-joueurs.

---

## Fonctionnalités

**Table de jeu**
- Carte interactive avec grille, pan/zoom
- Tokens positionnables, redimensionnables, avec rotation
- Brouillard de guerre Pixi.js (exploration persistante, clippée par les murs)
- Murs (solid, invisible, porte, fenêtre) avec blocage vision et collision tokens
- Lumières dynamiques par token (halo Pixi.js, blend mode `add`)
- Cycle jour/nuit (overlay `multiply`, percé par les sources lumineuses)
- Vision joueur/MJ (portée, angle, mode darkvision/blindsight/truesight)
- Templates de rencontres avec spawn en formation automatique

**Temps réel**
- SignalR — tokens, characters, maps, stages, chat, journal, combat, conditions
- Pings carte (appui 0,45 s avec jauge, couleur du joueur ; Alt = alerte, Maj du MJ = « Regardez ici » ; flèche si hors de la vue)
- Curseurs en direct des membres sur la carte (point discret, masquables avec P)
- Qui parle : anneau autour du jeton (détection de la voix ou appuyer pour parler, micro jamais envoyé)
- Présence des joueurs, rejoin automatique après reconnexion

**Gestion de campagne**
- Univers → Campagnes → Cartes → Scènes → Tokens
- Chat (texte, dés `/r`, jets secrets `/sr`, chuchotements)
- Journal de session (TipTap, public/privé, groupé par mois)
- Tracker d'initiative avec HP bar
- Inventaire générique + don d'objet entre personnages
- Statuts visuels tokens (aura, ring, badges, animations CSS)

**Plateforme narrative**
- Lore (articles markdown, tags, liés aux personnages)
- Timeline (événements fictifs, tri personnalisé)
- Page Personnages du lore avec portrait et articles associés

**Administration**
- Système d'invitation (pas d'inscription libre)
- 3 rôles : SuperAdmin, Admin, Player
- Reset mot de passe par email (Mailgun SMTP)
- Gestionnaire de médias (upload, dossiers, thumbnails)

---

## Stack technique

| Couche | Technologie |
|--------|-------------|
| Backend | .NET 10 / ASP.NET Core / C# |
| Base de données | PostgreSQL + EF Core 10 (Npgsql) |
| Temps réel | SignalR |
| Auth | JWT Bearer |
| Frontend | Vue 3 + TypeScript + Quasar 2.x (PWA) |
| State | Pinia |
| Rendu jeu | Pixi.js 8 |
| HTTP | Axios |
| Reverse proxy | Traefik v3 + Let's Encrypt |
| Conteneurs | Docker + Compose |

---

## Démarrage rapide

### Prérequis

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (Windows/Mac) ou Docker + Compose (Linux)
- Git

### Test local

```powershell
git clone <repo> noctaris
cd noctaris

# Lancer la stack (build ~3-5 min au premier démarrage)
.\scripts\start-local.ps1 -Build
```

| Service | URL |
|---------|-----|
| Frontend | http://localhost:3000 |
| API | http://localhost:8080/api |
| Swagger | http://localhost:8080/swagger |

Créer le premier compte SuperAdmin :

```powershell
curl -X POST http://localhost:8080/api/auth/bootstrap `
  -H "Content-Type: application/json" `
  -d '{"token":"bootstrap","pseudo":"Admin","password":"TonMotDePasse1!","firstName":"Admin","lastName":"Admin"}'
```

### Déploiement VPS Debian

```bash
git clone <repo> /opt/noctaris
cd /opt/noctaris
cp .env.example .env
nano .env  # remplir DOMAIN, POSTGRES_PASSWORD, JWT_KEY, SMTP_PASSWORD, ACME_EMAIL

bash scripts/deploy-prod.sh --install-docker --bootstrap
```

Le script vérifie le `.env`, les DNS, configure Traefik, build et démarre tout.
Certificats HTTPS Let's Encrypt générés automatiquement.

DNS à créer chez ton registrar (ex. OVH → Zone DNS → entrées A) :
```
noctaris.mondomaine.fr     →  IP_VPS
api.noctaris.mondomaine.fr →  IP_VPS
```

Voir [documents/deploiement-docker.md](documents/deploiement-docker.md) pour le guide complet.

---

## Structure du projet

```
backend/Noctaris/        .NET 10 API
  Controllers/           10 contrôleurs REST
  Services/              Logique métier
  Repositories/          Data access (pattern Repository)
  Entities/              19 entités EF Core
  Hubs/GameHub.cs        Hub SignalR
  Migrations/            19 migrations (auto-appliquées au démarrage)

frontend/src/
  pages/                 Login, Home, World, Campaign, GamePage
  components/game/       Carte, tokens, fog, panneaux MJ
  stores/                13 stores Pinia
  composables/           useGridSnap, usePanZoom, useRealtime...
  pixi/                  BackgroundLayer, PixiTokenLayer, LightLayer, FogLayer...
  boot/realtime.ts       Client SignalR

documents/               Docs techniques et roadmap
scripts/                 start-local.ps1, deploy-prod.sh
```

---

## Variables d'environnement

Copier `.env.example` → `.env` et remplir :

| Variable | Description |
|----------|-------------|
| `DOMAIN` | Domaine de base (ex: `noctaris.mondomaine.fr`) |
| `ACME_EMAIL` | Email pour alertes Let's Encrypt |
| `POSTGRES_PASSWORD` | Mot de passe PostgreSQL |
| `JWT_KEY` | Clé secrète JWT (min 64 chars) — `openssl rand -base64 64` |
| `SMTP_*` | Configuration email (reset mot de passe, invitations) |

---

## Mise à jour

```bash
git pull
docker compose up -d --build
```

Les migrations EF Core s'appliquent automatiquement.

---

## Documentation

| Document | Contenu |
|----------|---------|
| [deploiement-docker.md](documents/deploiement-docker.md) | Guide déploiement complet (local + prod) |
| [deploiement-debian.md](documents/deploiement-debian.md) | Déploiement sans Docker (systemd + Nginx) |
| [roadmap.md](documents/roadmap.md) | Vision produit et phases |
| [features.md](documents/features.md) | Fonctionnalités implémentées |
| [feature-vision-lighting.md](documents/feature-vision-lighting.md) | Système vision + lumières |
| [plan-migration-pixi.md](documents/plan-migration-pixi.md) | Migration Pixi.js unifiée |
