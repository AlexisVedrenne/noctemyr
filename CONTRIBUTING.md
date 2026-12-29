# Contributing to Noctemyr

Thanks for your interest! Bug reports, ideas, translations, game systems and code are all welcome.

- **Questions and ideas:** GitHub Discussions.
- **Bugs:** an issue, using the bug report template.
- **Security problems:** never in a public issue, see [SECURITY.md](SECURITY.md).

Please follow the [Code of Conduct](CODE_OF_CONDUCT.md).

---

## Before you code

For anything bigger than a small fix, open an issue or a discussion first, so we can agree on the approach before you spend time on it.

Good first contributions:
- a **game system** (see [Add a game system](docs/en/dev/game-system.md));
- a **translation** or translation fixes (see [Translate](docs/en/dev/translation.md));
- issues labelled `good first issue`.

---

## Running Noctemyr locally

Requirements: .NET 10 SDK, Node.js 24 (npm 11), Docker (for PostgreSQL), and the EF Core tool (`dotnet tool install --global dotnet-ef`).

### Database

```bash
docker run -d --name noctemyr-dev-db -e POSTGRES_USER=dev -e POSTGRES_PASSWORD=dev \
  -e POSTGRES_DB=noctemyr_dev -p 5432:5432 postgres:17-alpine
```

### Backend

Secrets stay out of the repository: use `dotnet user-secrets`.

```bash
cd backend/Noctaris
dotnet user-secrets set JwtKey "<any random string of 64+ characters>"
dotnet user-secrets set ConnectionStrings:DefaultConnection "Host=localhost;Port=5432;Database=noctemyr_dev;Username=dev;Password=dev"
dotnet run
```

Migrations are applied on startup. On an empty database the backend logs a first-run link (`…/setup?token=…`): open it to create the administrator account. To use a fixed token instead: `dotnet user-secrets set Bootstrap:Token "<value>"`.

### Frontend

```bash
cd frontend
npm ci
echo "API_BASE_URL=http://localhost:5270/api" > .env    # the backend address
npx quasar dev                                           # http://localhost:9000
```

Quasar only reads `API_BASE_URL` when it is declared in `frontend/.env`. On Windows PowerShell 5, create that file in an editor: `>` writes it in an encoding Quasar cannot read.

---

## Tests

The integration suites need a backend on an **empty** database (they create their own accounts), started with `Bootstrap__Token=bootstrap` (the first-run token they send). Never point them at real data. The header of `tests/integration/access-control.mjs` gives the exact setup; run them in this order:

```bash
node tests/integration/access-control.mjs
node tests/integration/token-sheet.mjs
node tests/integration/snapshot-cache.mjs
node tests/integration/services.mjs
node tests/integration/shared-characters.mjs
node tests/integration/signup.mjs   # reads the mails: see the settings in its header
node tests/integration/storage.mjs
node tests/integration/messages.mjs
```

Browser tests (Playwright): see `tests/e2e/README.md`.

Before opening a pull request:

```bash
cd frontend && npx vue-tsc --noEmit && npm run lint
cd backend/Noctaris && dotnet build
node scripts/check-file-size.mjs      # from the repository root
node scripts/check-translations.mjs   # every server message has its English
```

---

## Conventions

- **Commits:** [Conventional Commits](https://www.conventionalcommits.org/) (`feat(game): …`, `fix(api): …`, `docs: …`), in English.
- **Code and comments** in English.
- **Interface text** always goes through `t()` (vue-i18n): French is the source, English mirrors it. No hard-coded text in new components.
- **Server errors:** throw `AppException(message, statusCode)` (404 not found, 403 forbidden, 400 invalid); every new message gets its English in `Localization/EnglishMessages.cs` (or `MessageTranslator.cs` when it carries values), checked by `scripts/check-translations.mjs`. No try / catch in controllers.
- **Access control:** every content endpoint checks membership / GM rights through `ICampaignAccessService`; data reserved to the GM is only sent to the `:gm` SignalR sub-group.
- **Database:** never write an EF Core migration by hand. Change the entities, then run `dotnet ef migrations add <Name>`.
- **Frontend:** Quasar components first; Pixi layers for anything drawn on the map; respect reduced motion (`useReducedMotion`).
- **File size:** one responsibility per file, 300 lines as a target and 400 at most (`scripts/check-file-size.mjs`). Files that were already longer are listed in `scripts/file-size-baseline.json` and may only shrink: move a part out before adding to them. Split by topic (child component, composable, service), not at an arbitrary line. Generated data is exempt.
- **Line endings:** keep the line endings of the file you edit.

The documentation for contributors starts at [docs/en/dev/](docs/en/dev/index.md). The project's rules are in `CLAUDE.md` (root and main folders) and the architecture in `documents/architecture/` (both in French).

### Where things go

| Folder | Content |
|---|---|
| `frontend/src/components/game/` | The game screen. `hud/` bars, rail and party panel; `map/` the Pixi stage and what sits on the map (overlays, pings, cursors, radial menu); one folder per side panel (`actors/`, `chat/`, `combat/`, `journal/`, `pins/`, `lights/`, `weather/`, `scenes/`, `rules/`, `playlist/`, `encounter/`), `sheet/` character sheet, inventory, notes, `dice/`; `page/` the sections of `GamePage`. No file at the root. |
| `frontend/src/composables/` | `map/` map, tools, vision, fog, walls, roofs, rulers (`map/stage/` what `PixiStage` keeps in step with the page); `realtime/` SignalR handlers; `audio/` sounds and voice; `game/` game screen logic (keyboard, view, status, combat rules; `game/page/` the state of `GamePage`); `ui/` shared helpers (dialogs, motion, editor); `campaigns/`, `worlds/` pages outside the game. |
| `frontend/src/realtime/` | The SignalR client: connection, subscribers, and `events/` with the server events by domain (same domains as `Services/Realtime` on the server). |
| `frontend/src/game-systems/<key>/` | Everything of one game system (sheet, rules, texts, docs). |
| `frontend/src/stores/`, `utils/`, `pixi/` | One Pinia store per domain; small pure helpers; Pixi layers. Flat on purpose, except the parts of one big layer (`pixi/weather/`, `pixi/token/`). |
| `backend/Noctaris/Entities/` | EF Core entities by domain (`Users`, `Worlds`, `Campaigns`, `Characters`, `Maps`, `Combat`, `Chat`, `Media`, `Audio`). Their namespace stays `Noctaris.Entities` whatever the folder: the EF model snapshot names types by namespace. |
| `backend/Noctaris/Services/`, `Repositories/`, `DTOs/` | One folder per domain; controllers flat, one per resource. |

A new file goes in the folder of its domain; a new domain gets its own folder rather than growing a flat one.

---

## Pull requests

- Start from the `dev` branch and target it. `master` is the latest published version.
- One topic per pull request, with a clear description of what changes and why.
- Add or update tests when you change behaviour, and a line in `CHANGELOG.md` when players or hosts will notice.
- Screenshots or a short video for any visible change.
- CI must pass: file sizes, types, lint and the API build. It does not run the integration and browser suites on a pull request (a maintainer starts them by hand): run them locally first.

---

## Developer Certificate of Origin (DCO)

Noctemyr uses the [Developer Certificate of Origin](https://developercertificate.org/). By signing off a commit, you certify that you wrote the change or otherwise have the right to submit it under the project's license (AGPL-3.0-or-later).

Sign off every commit with `-s`:

```bash
git commit -s -m "fix(game): keep the ping arrow above the rail"
```

This adds a line with your name and email:

```
Signed-off-by: Your Name <you@example.com>
```

Use a real name or a consistent pseudonym. GitHub's noreply address is fine as the email. Commits without a sign-off cannot be merged.

Contributors are volunteers: contributing does not give any share of revenue, and the code you contribute stays under the AGPL.

---

## Use of AI

AI coding assistants are allowed, under the same rules as any other code:

- you **understand** every line you submit and can explain it in review;
- you **tested** it (tests, and by hand for anything visible);
- you **say so** in the pull request description when an assistant wrote a significant part;
- the sign-off (DCO) is yours: you are responsible for the change.

Not accepted: images, art, music or sounds made with an **AI generator**, game text an AI made up, and large unreviewed generated pull requests. New art comes from a person, under a licence compatible with the AGPL, and is credited in `NOTICE.md`.
