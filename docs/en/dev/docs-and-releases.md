# Docs and releases

## This site

It is in `docs/`, with [VitePress](https://vitepress.dev/). `docs/fr/` and `docs/en/` hold **the same files**.

```bash
cd docs
npm ci
npm run dev      # http://localhost:5173
npm run build    # checks, then builds
```

To add a page: a file in each language, then a line in `.vitepress/sidebar.ts`. The build fails when a language or a screenshot is missing, or when a link is dead.

The rules of the game systems are not copied: the pages read `frontend/src/game-systems/<key>/rules.<language>.md`.

## Screenshots

A script takes them, on a sample campaign. In a page:

```md
<Shot name="combat" alt="What the picture shows" />
```

The interface changed? Run the script again:

1. An API on port 5099 with an **empty** database, as for the [tests](/dev/tests), and the built front end served on 9100.
2. `node docs/demo/shots.mjs fr`, then an empty database again, and `node docs/demo/shots.mjs en`.
3. To redo only some: `node docs/demo/shots.mjs en 'combat|sky'`.

`docs/demo/shot-list.mjs` describes each screenshot. The maps and portraits of the sample come from artists, who must be credited: see the [credits](/play/credits). `docs/demo/make-art.mjs` prepares them. Never put an AI-generated image there.

## Publishing a version

Numbers follow [SemVer](https://semver.org/). Once the tests pass:

```bash
git tag -a v0.2.0 -m "What changes"
git push origin v0.2.0
scripts/docker-publish.sh 0.2.0
```

The script builds the `noctemyr-api` and `noctemyr-web` images for amd64 and arm64, then pushes them to `ghcr.io`. Sign in first with `docker login ghcr.io`. For a fork: `PREFIX=ghcr.io/your-account`.

A published number never changes its content: an oversight is fixed with the next number.
