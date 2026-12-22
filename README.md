# Noctaris

**A self-hosted virtual tabletop (VTT) for tabletop role-playing games.**
Interactive maps with walls, dynamic lights, fog of war, weather and day / night, real-time play for the game master and players, campaign and world management, and a mobile companion.

[Français](README.fr.md) · [License: AGPL-3.0](LICENSE) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

> **Status:** active development, not yet released. Interfaces and data may still change between versions.

---

## Features

**The table**
- Maps made of stacked levels, grid, pan / zoom, smooth token movement
- Walls (solid, invisible, door, window), lockable doors and windows, door sounds
- Line of sight and fog of war with persistent exploration, clipped by walls
- Dynamic lights on tokens and placed lights, 12 animations (torch, fire, candle, pulse, magic, waves, emergency beacon…) with speed and strength
- Day / night cycle with a sky palette that moves through the hours
- Weather (rain, storm with lightning, snow, blizzard, sand, fog, ash, leaves…) with cross-fades, wind direction and sound; drifting cloud shadows; roofs that keep the weather out
- Vision per token (range, angle, darkvision, blindsight, truesight)
- Ruler and ephemeral drawing, both shared live
- Pings (hold to ping, alert, "look here" that centers every screen), live cursors of every member
- Voice activity: a ring around the token of whoever speaks (voice detection or push-to-talk; audio never leaves the browser)

**Play**
- Combat tracker: server-side initiative, drag to reorder, damage / healing, hidden HP, boss bars
- Chat with dice (`/r`), secret rolls (`/sr`) and whispers
- Character sheets per game system, per-token sheets and inventories, item giving
- Player notes on characters (private or shared)
- Encounter templates spawned in formation on the grid
- Token conditions with auras and animations
- Session journal, map pins, playlists and ambient sound
- Mobile companion: the game without the map, for phones (sheet, dice, combat, chat)

**Campaigns and worlds**
- Worlds → campaigns → maps → levels → tokens
- Lore articles, timeline, characters shared between campaigns of a world
- Invitations, roles, player colors and pronouns
- Media library with folders and a reusable resource library
- Map export / import (ZIP)

**Game systems**
- Pluggable game systems (backend `IGameSystem` + frontend adapter and sheet)
- Included: Simple JDR, Vestigia, Les Cendres (homebrew systems), a generic system set up by the GM, and 5E (SRD 5.2.1, compatible with fifth edition; see `NOTICE.md`)

**Interface**
- French and English
- Installable as a PWA

---

## Tech stack

| Layer | Technology |
|-------|------------|
| Backend | .NET 10, ASP.NET Core, Entity Framework Core 10, PostgreSQL (Npgsql) |
| Real time | SignalR |
| Frontend | Vue 3, TypeScript, Quasar 2, Pinia, Pixi.js 8 |
| Cache (optional) | Redis |
| Deployment | Docker Compose, Traefik + Let's Encrypt |
| Tests | Node integration suites (API + SignalR), Playwright end-to-end |

---

## Quick start (Docker)

Requirements: Docker with Compose, Git.

```bash
git clone https://github.com/AlexisVedrenne/noctaris.git
cd noctaris
cp .env.example .env.local-docker      # fill in the values
docker compose -f docker-compose.yml -f docker-compose.local.yml --env-file .env.local-docker up -d --build
```

On Windows, `.\scripts\start-local.ps1 -Build` does the same (and creates `.env.local-docker` on first run).

| Service | URL |
|---------|-----|
| App | http://localhost:3000 |
| API | http://localhost:8080/api |

### First run

While the instance has no account, the app shows the **First run** page, where you create the administrator account. It asks for a **first-run token**, so that nobody else can claim a fresh instance:

```bash
docker compose -f docker-compose.yml -f docker-compose.local.yml logs api | grep "setup?token"
# No account yet. Create the administrator at http://localhost:3000/#/setup?token=...
```

Open that link (the token is filled in for you). The token is random, drawn at each start while no account exists, and only works once. To choose it yourself (scripts), set `BOOTSTRAP_TOKEN` in the env file.

Registration is by invitation: the administrator invites the other users from the Administration page.

### Production

Copy `.env.example` to `.env`, fill it in, then run `scripts/deploy-prod.sh --bootstrap` on a Linux server (it prints the first-run link). Traefik serves the app over HTTPS with Let's Encrypt certificates. Database migrations are applied automatically on startup.

HTTPS is required in production: browsers only allow the microphone (voice activity) on secure origins.

Full guide (French for now): [documents/docker/deploiement-docker.md](documents/docker/deploiement-docker.md).

### Configuration

| Variable | Description |
|----------|-------------|
| `DOMAIN` | Base domain, e.g. `noctaris.example.com` |
| `ACME_EMAIL` | Email for Let's Encrypt notices |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | Database |
| `JWT_KEY` | Long random secret, e.g. `openssl rand -base64 64` |
| `BOOTSTRAP_TOKEN` | Optional first-run token; empty = random, written to the API logs |
| `SMTP_*` | Mail server for invitations and password resets |

### Updating

```bash
git pull
docker compose up -d --build
```

---

## Development

See [CONTRIBUTING.md](CONTRIBUTING.md) to run the backend and frontend locally and to run the tests.

```
backend/Noctaris/   .NET API (controllers, services, repositories, entities, SignalR hub, migrations)
frontend/src/       Vue app (pages, components, Pinia stores, composables, Pixi layers, game systems, i18n)
tests/integration/  API + SignalR integration suites
tests/e2e/          Playwright browser tests
documents/          Design notes, roadmap, guides (mostly in French)
```

---

## Use of AI

Noctaris is developed with the help of an AI coding assistant (Claude); commits written with it say so. Every change is reviewed and covered by the integration and end-to-end test suites run in CI.
The product ships **no AI-generated images, art or game text**. See [CONTRIBUTING.md](CONTRIBUTING.md#use-of-ai) for the rules on AI-assisted contributions.

---

## License

Noctaris is free software, licensed under the [GNU Affero General Public License v3.0 or later](LICENSE).
If you run a modified version as a network service, you must offer its source code to its users.
Third-party components and their licenses are listed in [NOTICE.md](NOTICE.md).
