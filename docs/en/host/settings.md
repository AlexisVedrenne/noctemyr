# Settings

Settings go in a `.env` file, next to `docker-compose.yml`. Start from [`.env.example`](https://github.com/AlexisVedrenne/noctemyr/blob/HEAD/.env.example). None is required locally. Apply them with `docker compose up -d`.

## Address

| Setting | Default | Role |
|---|---|---|
| `NOCTEMYR_PORT` | `8080` | Port of the app on the machine |
| `NOCTEMYR_BIND` | `0.0.0.0` | Who can reach it. `127.0.0.1`: this machine only |
| `DOMAIN` | — | Domain name |
| `COMPOSE_PROFILES` | — | `https` for Caddy, `redis` for the cache, `https,redis` for both |
| `PUBLIC_URL` | from `DOMAIN` | Address written in links, if it is different |

## Database and secrets

| Setting | Default | Role |
|---|---|---|
| `POSTGRES_PASSWORD` | `noctaris` | Database password. **Required online**, read when the database is created |
| `POSTGRES_USER`, `POSTGRES_DB` | `noctaris` | User and name of the database |
| `JWT_KEY` | random | Key that signs the sessions. Kept in the `api_data` volume |
| `BOOTSTRAP_TOKEN` | random | Token of the first account |

## Mail

Optional. Without it, invitations give a link to pass on, and forgotten-password links are written to the logs:

```bash
docker compose logs api | grep "Password reset"
```

| Setting | Default | Role |
|---|---|---|
| `SMTP_HOST` | — | Outgoing server |
| `SMTP_PORT` | `465` | Port |
| `SMTP_USE_SSL` | `true` | `true` for port 465, `false` for port 587 (the connection is then encrypted when the server offers it) |
| `SMTP_USERNAME`, `SMTP_PASSWORD` | — | Credentials |
| `SMTP_FROM_ADDRESS`, `SMTP_FROM_NAME` | — | Sender |

[Open registration](/host/administration#open-registration) needs a mail server.

## Legal pages

If your instance is open to other people, you must say who runs it and what it keeps. Give the address of your pages: the **About** page links to them.

| Setting | Default | Role |
|---|---|---|
| `LEGAL_URL`, `PRIVACY_URL` | — | Legal notice and privacy |
| `LEGAL_URL_FR`, `PRIVACY_URL_FR` | the same | Their French version |

## Disk, cache, version

| Setting | Default | Role |
|---|---|---|
| `STORAGE_RESERVE_MB` | `2048` | Space kept free, in MB. Below it, uploads are refused so that the database keeps working |
| `REDIS_URL` | — | `redis:6379` with the `redis` profile. Makes level changes faster on large tables |
| `NOCTEMYR_VERSION` | `latest` | A fixed version, for example `0.2.0` |
| `NOCTEMYR_IMAGE_PREFIX` | `ghcr.io/alexisvedrenne` | Another registry, for a fork |
