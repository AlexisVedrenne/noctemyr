# Noctemyr documentation site

VitePress site, in English (`en/`, served at the root) and French (`fr/`): same files in both.

```bash
npm ci
npm run dev      # http://localhost:5173
npm run build    # check.mjs (missing pages, screenshots) then the build (dead links)
```

- Menu: `.vitepress/sidebar.ts`. A new page needs a file in each language, a line there and one in `descriptions.ts`.
- Search engines: `.vitepress/descriptions.ts` holds the summary of each page, `.vitepress/seo.ts` the titles, the official addresses and the link previews.
- Rules of the game systems: read from `frontend/src/game-systems/<key>/rules.*.md`, never copied.
- Screenshots: `<Shot name="…" alt="…" />` shows `public/shots/<language>/<name>.webp`. `<Compare left="…" right="…" … />` lays two of them on each other, with a bar to drag.

## Sample campaign and screenshots (`demo/`)

| File | Role |
|---|---|
| `CREDITS.md` | Artists and licences of the maps and portraits |
| `make-art.mjs` | Prepares them into `images/` from the originals (downloaded into `.cache/`) |
| `layout.mjs` | Walls, lights and tokens, placed on the drawings |
| `texts.mjs`, `seed.mjs` | Creates the campaign through the API, in either language |
| `table.mjs`, `keeper.mjs`, `Dockerfile` | Prepares the tables of a demo instance with that campaign, and keeps some ready |
| `video.mjs`, `video-scenes.mjs`, `video-edit.sh`, `video-loop.sh` | Films the presentation in either language, cuts it, then makes the moving picture of the README |
| `shots.mjs`, `shot-list.mjs` | Takes the screenshots |

The browser is the one of `tests/e2e` (`npm ci` there first). `shots.mjs` needs an API on port 5099 with an **empty** database, started with `Bootstrap__Token=bootstrap`, and the front end built for it and served on 9100 (`tests/CLAUDE.md`). One language per empty database:

```bash
node docs/demo/shots.mjs fr
node docs/demo/shots.mjs en            # on a new empty database
node docs/demo/shots.mjs en 'combat'   # only some, on the same database
```

The maps and portraits are the work of artists (`demo/CREDITS.md`). Keep their credit wherever the images or the screenshots go. Never an image from an AI generator, here or in the app.

### The film (`public/film/`)

Played by the app itself, on a computer with a graphics card. Same API and front end as the screenshots, a new empty database for each language:

```bash
node docs/demo/video.mjs fr film/fr
docs/demo/video-edit.sh film/fr noctemyr-fr     # ffmpeg comes in Docker
docs/demo/video-loop.sh film/noctemyr-fr.mp4 docs/public/film/noctemyr-fr-loop.webp
```

Only `-small.mp4` (renamed `noctemyr-fr.mp4`) and `.webp` go to `public/film/`, with the `-loop.webp` made by `video-loop.sh`. The 1080p film and the GIF are for announcements. The last picture credits the artists: keep it.

## Publishing

On the project's server (`noctemyr.com`; the app is at `app.noctemyr.com`, the demo at `demo.noctemyr.com`, all in `.vitepress/site.ts`), as a Docker image:

```bash
scripts/docker-publish.sh docs                              # from the root, in Git Bash
docker compose pull docs && docker compose up -d docs       # on the server
```

The image is `docs/Dockerfile`, the service `docker-compose.docs.yml` (its header gives the settings).

Or on GitHub Pages: `.github/workflows/docs.yml` publishes to GitHub Pages, by hand only ("Run workflow"). It needs a public repository (or a paid plan) and Settings › Pages › Source = GitHub Actions. With a custom domain, set it in Settings › Pages before running the workflow: the links of the site depend on it.
