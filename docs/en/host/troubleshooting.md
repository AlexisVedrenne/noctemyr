# Troubleshooting

Always start with these two commands:

```bash
docker compose ps
docker compose logs --tail 100 api
```

Every service must be `healthy`.

## Installation

| Problem | Solution |
|---|---|
| Port 8080 is already in use | `NOCTEMYR_PORT=8090` in `.env` |
| The server refuses to start with `DOMAIN` | `POSTGRES_PASSWORD` is missing |
| Database password error after changing it | It is set at creation. Put the old one back, or change it in PostgreSQL too |
| No HTTPS certificate | The DNS must already point to the machine and port 80 be reachable. `docker compose logs caddy` |
| The link of the first account no longer works | It changes at each restart: read the logs again |

## During the game

| Problem | Solution |
|---|---|
| A player sees nothing | Turn on their character's **vision**, and check that one of their tokens is on the level |
| A player cannot move | The campaign must be **Active**, and "Move their tokens" turned on |
| A player cannot change their sheet | Turn on **Edit characters** in the settings |
| "Connection lost" again and again | Your proxy blocks the WebSockets on `/api/hubs/` |
| No sound | Click once in the page, then check **My volumes** |
| The microphone is refused | HTTPS is needed, or `localhost` |
| The map is slow | Lower the fog **resolution**, the weather, or the size of the image. Check that hardware acceleration is on in the browser |

## Refused uploads

| Message | Cause |
|---|---|
| "Not enough space" | The limit of the account is reached: delete files, or raise the limit |
| "The server is almost out of disk space" | Less than `STORAGE_RESERVE_MB` is left on the disk: free some space |
| Error 413 without a message | Your proxy limits the size of uploads |

## Mail

Nothing arrives? `docker compose logs api | grep -i mail`. Port 587: `SMTP_USE_SSL=false`. Port 465: `true`.

## Starting over

`docker compose down -v` erases **everything**, data included.
