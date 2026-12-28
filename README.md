# Noctemyr

**A self-hosted virtual tabletop (VTT) for tabletop role-playing games.**
Interactive maps with walls, dynamic lights, fog of war, weather and day / night, real-time play for the game master and players, campaign and world management, and a mobile companion.

[Français](README.fr.md) · [License: AGPL-3.0](LICENSE) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

> **Status:** young and in active development. Interfaces and data may still change between versions: see the [changelog](CHANGELOG.md).

[![Noctemyr in motion: night falls on an inn, a door opens and shows the room, a fight begins](docs/public/film/noctemyr-en-loop.webp)](https://demo.noctemyr.com)

<sub>Cartography by [Dyson Logos](https://dysonlogos.blog/). Portraits: see the [credits](https://noctemyr.com/play/credits).</sub>

**[Try it in your browser](https://demo.noctemyr.com)**: a table of your own for three hours, no account, nothing to install.

**Website and documentation: [noctemyr.com](https://noctemyr.com)** — [play](https://noctemyr.com/play/) · [run a game](https://noctemyr.com/gm/) · [host](https://noctemyr.com/host/) · [contribute](https://noctemyr.com/dev/)

**What comes next: the [roadmap](https://noctemyr.com/roadmap).** Ideas are welcome in the [discussions](https://github.com/AlexisVedrenne/noctemyr/discussions/categories/ideas).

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
- Included: D20 Express, Vestigia, Les Cendres (homebrew systems), a generic system set up by the GM, and 5E (SRD 5.2.1, compatible with fifth edition; see `NOTICE.md`)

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
| Deployment | Docker Compose (prebuilt images), Caddy for HTTPS |
| Tests | Node integration suites (API + SignalR), Playwright end-to-end |

---

## Self-hosting (Docker)

Requirements: Git, and Docker with Compose (Docker Desktop on Windows / macOS). Nothing to fill in to try it.

```bash
git clone https://github.com/AlexisVedrenne/noctemyr.git
cd noctemyr
# Prebuilt images:
docker compose up -d
# Or, instead, built from the sources (a few minutes):
docker compose -f docker-compose.yml -f docker-compose.build.yml up -d --build
```

Open **http://localhost:8080**. One address serves everything (the web container relays `/api` and the real time to the API).

### First run

While the instance has no account, the app shows the **First run** page, where you create the administrator account with a **first-run token** (nobody else can claim a fresh instance):

```bash
docker compose logs api | grep setup            # in PowerShell: | Select-String setup
# No account yet. Create the administrator at http://localhost:8080/#/setup?token=...
```

Open that link. The token is random, drawn at each start while no account exists. Registration is then by invitation, or open to everyone if you turn it on (Administration page).

### Online with a domain

Point a domain to the machine, open ports 80 and 443, and put in a `.env` file next to `docker-compose.yml`:

```ini
DOMAIN=jdr.example.org
COMPOSE_PROFILES=https
POSTGRES_PASSWORD=a-long-random-password
```

`docker compose up -d`: Caddy gets and renews the HTTPS certificate. HTTPS is needed to play over the internet: browsers only allow the microphone on secure addresses (and `localhost`).

Every setting (port, mail, Redis cache, version) is described in [`.env.example`](.env.example). Full guide: [noctemyr.com/host](https://noctemyr.com/host/) (backups, behind your own proxy, updates).

### Updating

```bash
docker compose pull && docker compose up -d          # prebuilt images
git pull && docker compose -f docker-compose.yml -f docker-compose.build.yml up -d --build   # from the sources
```

Database migrations are applied automatically on startup.

---

## Development

See [CONTRIBUTING.md](CONTRIBUTING.md) to run the backend and frontend locally and to run the tests.

```
backend/Noctaris/   .NET API (controllers, services, repositories, entities, SignalR hub, migrations)
frontend/src/       Vue app (pages, components, Pinia stores, composables, Pixi layers, game systems, i18n)
tests/integration/  API + SignalR integration suites
tests/e2e/          Playwright browser tests
docs/               Documentation site (VitePress, English and French)
documents/          Design notes, roadmap, guides (mostly in French)
```

---

## Use of AI

Noctemyr is developed with the help of an AI coding assistant (Claude); commits written with it say so. Every change is reviewed and covered by the integration and end-to-end test suites.
No image, music or voice generator was used. The app's sceneries, moon emblem, game system logos and synthesized sounds are **code**, written with the assistant like the rest, and the assistant helped write the rules pages and their translations. The homebrew game systems were designed by the author. Maps, portraits, fonts and recorded sounds are the work of credited people ([NOTICE.md](NOTICE.md)). See [CONTRIBUTING.md](CONTRIBUTING.md#use-of-ai) for the rules on AI-assisted contributions.

---

## License

Noctemyr is free software, licensed under the [GNU Affero General Public License v3.0 or later](LICENSE).
If you run a modified version as a network service, you must offer its source code to its users.
Third-party components and their licenses are listed in [NOTICE.md](NOTICE.md).
