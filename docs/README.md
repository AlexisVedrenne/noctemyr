# Noctaris documentation site

VitePress site, in English (`en/`, served at the root) and French (`fr/`): same files in both.

```bash
npm ci
npm run dev      # http://localhost:5173
npm run build    # check.mjs (missing pages, screenshots) then the build (dead links)
```

- Menu: `.vitepress/sidebar.ts`. A new page needs a file in each language and a line there.
- Rules of the game systems: read from `frontend/src/game-systems/<key>/rules.*.md`, never copied.
- Screenshots: `<Shot name="…" alt="…" />` shows `public/shots/<language>/<name>.webp`.

## Sample campaign and screenshots (`demo/`)

| File | Role |
|---|---|
| `art.js`, `layout.mjs` | The maps and tokens, drawn by code; walls and rooms |
| `make-art.mjs` | Draws them into `images/` |
| `texts.mjs`, `seed.mjs` | Creates the campaign through the API, in either language |
| `shots.mjs`, `shot-list.mjs` | Takes the screenshots |

The browser is the one of `tests/e2e` (`npm ci` there first). `shots.mjs` needs an API on port 5099 with an **empty** database, started with `Bootstrap__Token=bootstrap`, and the front end built for it and served on 9100 (`tests/CLAUDE.md`). One language per empty database:

```bash
node docs/demo/shots.mjs fr
node docs/demo/shots.mjs en            # on a new empty database
node docs/demo/shots.mjs en 'combat'   # only some, on the same database
```

The pictures of the sample are procedural drawings: their code was written with an AI assistant, like other parts of the repository; no image generator was used. They are not part of the app.

## Publishing

`.github/workflows/docs.yml` publishes to GitHub Pages, by hand only ("Run workflow"). It needs a public repository (or a paid plan) and Settings › Pages › Source = GitHub Actions.
