# Install with Docker

Noctemyr runs at home, on a PC, a small server or a VPS. You need **Docker** with Compose: Docker Desktop on Windows and macOS, Docker Engine on Linux.

## Try it on your computer

```bash
git clone https://github.com/AlexisVedrenne/noctaris.git
cd noctaris
docker compose up -d
```

Open `http://localhost:8080`. There is nothing to fill in.

Without Git, three files in one folder are enough: `docker-compose.yml`, `Caddyfile` and, if you change settings, `.env`.

::: details Build from the sources
```bash
docker compose -f docker-compose.yml -f docker-compose.build.yml up -d --build
```
Allow a few minutes the first time.
:::

## Create the administrator account

On the first run, the app asks for a **token**: this way, nobody else can claim a fresh instance. Its link is in the logs:

```bash
docker compose logs api | grep setup
```

In PowerShell:

```powershell
docker compose logs api | Select-String setup
```

Open that link and create your account. As long as no account exists, the token changes at each restart. To choose it yourself, set `BOOTSTRAP_TOKEN` in `.env`.

## Play on your home network

Other devices open `http://<address of this PC>:8080`, for example `http://192.168.1.20:8080`.

Put that address in `.env`, so that invitation links are right, then run `docker compose up -d` again:

```ini
PUBLIC_URL=http://192.168.1.20:8080
```

On an `http://` address other than `localhost`, browsers refuse the microphone (who is speaking) and the installation of the app. Everything else works. To play over the internet: [Put it online](/host/online).

## What is running

| Container | Role |
|---|---|
| **web** | The app, and the relay to the API |
| **api** | The server |
| **db** | The PostgreSQL database |
| **caddy** | HTTPS, only when online |

Everything goes through one address. Your data is in Docker volumes: it survives updates.

## Next

[Invite your players](/host/administration), then [prepare the first game](/play/first-game). Think of [backups](/host/update-and-backup).
