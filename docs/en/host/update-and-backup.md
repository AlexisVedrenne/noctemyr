# Update and back up

## Backing up

Everything is in Docker volumes:

| Volume | Content |
|---|---|
| `postgres_data` | The database: accounts, campaigns, sheets |
| `api_uploads` | Images and sounds |
| `api_data` | The key that signs the sessions |

```bash
docker compose exec db pg_dump -U noctaris noctaris > noctaris-$(date +%F).sql
docker run --rm -v <project>_api_uploads:/data -v "$PWD":/backup alpine tar czf /backup/uploads.tgz -C /data .
```

`<project>` is the name of the folder. `docker volume ls` gives the exact name.

Keep both files together, **somewhere other than this machine**. A database without its images, or the other way round, is of little use.

## Restoring

On a fresh instance, before creating an account:

```bash
docker compose up -d db
docker compose exec -T db psql -U noctaris noctaris < noctaris-2026-12-23.sql
docker run --rm -v <project>_api_uploads:/data -v "$PWD":/backup alpine tar xzf /backup/uploads.tgz -C /data
docker compose up -d
```

Try it once before you need it.

## Updating

```bash
docker compose pull && docker compose up -d
```

1. **Back up first.** The database updates itself on startup, and there is no way back without a backup.
2. Avoid doing it during a game: it is down for a few seconds.
3. If `.env` contains `NOCTARIS_VERSION`, change the number.
4. Check with `docker compose ps` that everything is `healthy`.

From the sources: `git pull`, then the command with `docker-compose.build.yml`.

`docker image prune` then removes the old images.

::: danger Do not add -v
`docker compose down -v` and `docker volume prune` erase your data.
:::

## Version numbers

`0.2.1` reads major, minor, patch. A patch repairs, a minor version adds. Before `1.0`, a minor version may ask for a change in your settings: read the release notes.
