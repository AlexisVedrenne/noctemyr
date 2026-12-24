# REST API

The API the app uses. It is not frozen yet: it can change from one version to the next while Noctemyr is in `0.x`.

In development, **Swagger** lists every route and lets you try them: `http://localhost:5270/swagger`.

## Signing in

```bash
curl -X POST http://localhost:8080/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"pseudo":"morgan","password":"…"}'
```

The answer holds `token` and `user`. Then send the token with each request:

```
Authorization: Bearer <token>
```

It lasts 8 hours. Signing in is limited to 5 attempts per minute and per address.

## Principles

- JSON both ways, dates in UTC (ISO 8601).
- `Accept-Language: en` for messages in English; French otherwise.
- `X-Client-Id`: an identifier of your choice. It comes back in the real-time events, so you can recognise your own.
- An error returns `{ "message": "…" }`.

| Code | Meaning |
|---|---|
| 400 | Invalid request |
| 401 | Missing or expired token, or disabled account |
| 403 | You are not allowed |
| 404 | Not found |
| 409 | Already taken, or in conflict |
| 413 | Not enough space on the account |
| 429 | Too many requests |
| 507 | The server's disk is almost full |

## Main routes

| Prefix | Content |
|---|---|
| `/api/auth` | Sign-in, sign-up, invitations, password |
| `/api/user` | Your profile |
| `/api/world` | Worlds; `/lore`, `/timeline` and `/characters` below |
| `/api/campaign` | Campaigns, members, invitations, settings, status |
| `/api/campaign/{id}/combat` | Combat |
| `/api/campaign/{id}/encounter-templates` | Encounters |
| `/api/campaign/{id}/maps` | Export and import of maps |
| `/api/map` | Maps and levels; walls, roofs, lights, portals, time, weather |
| `/api/character` | Characters, sheets, inventory, notes, sharing |
| `/api/token` | Tokens and their conditions |
| `/api/chat`, `/api/journal`, `/api/mappin`, `/api/playlist` | Chat, journal, pins, music |
| `/api/media`, `/api/storage` | Files, folders, space used |
| `/api/gamesystems` | Systems offered by the instance |
| `/api/admin` | Accounts, settings, space of the instance |
| `/api/health` | Is the server answering? No sign-in needed |

Example: placing a light.

```bash
curl -X POST http://localhost:8080/api/map/stage/<id>/lights \
  -H "Authorization: Bearer <token>" -H "Content-Type: application/json" \
  -d '{"positionX":665,"positionY":400,"colorHex":"#ff8a2b","rangeMeters":9,"animation":"fire"}'
```

Positions are in pixels of the map image.
