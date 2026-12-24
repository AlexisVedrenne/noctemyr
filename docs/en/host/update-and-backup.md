# Update and back up

## Backing up

Everything is in Docker volumes:

| Volume | Content |
|---|---|
| `postgres_data` | The database: accounts, campaigns, sheets |
| `api_uploads` | Images and sounds |
| `api_data` | The key that signs the sessions |

```bash
docker compose exec db pg_dump -U noctaris noctaris > noctemyr-$(date +%F).sql
docker run --rm -v <project>_api_uploads:/data -v "$PWD":/backup alpine tar czf /backup/uploads.tgz -C /data .
```

`<project>` is the name of the folder. `docker volume ls` gives the exact name.

Keep both files together, **somewhere other than this machine**. A database without its images, or the other way round, is of little use.

## Restoring

On a fresh instance, before creating an account:

```bash
docker compose up -d db
docker compose exec -T db psql -U noctaris noctaris < noctemyr-2026-12-23.sql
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
3. If `.env` contains `NOCTEMYR_VERSION`, change the number.
4. Check with `docker compose ps` that everything is `healthy`.

From the sources: `git pull`, then the command with `docker-compose.build.yml`.

`docker image prune` then removes the old images.

::: danger Do not add -v
`docker compose down -v` and `docker volume prune` erase your data.
:::

## Coming from Noctaris

Noctemyr used to be called Noctaris. For an instance already running:

1. [Back up](#backing-up).
2. Replace `docker-compose.yml` with the new one. **Keep the same folder, with the same name**: Docker names the volumes after it, and another folder would start from an empty instance.
3. Keep your `.env`: the `NOCTARIS_…` settings still work. A number in `NOCTARIS_VERSION` must exist under the new name, from `0.2.0` on.
4. `docker compose pull && docker compose up -d`.

The database keeps `noctaris` as its name and user: do not change them. Accounts, campaigns and sign-ins are kept.

## Version numbers

`0.2.1` reads major, minor, patch. A patch repairs, a minor version adds. Before `1.0`, a minor version may ask for a change in your settings: read the release notes.
