# Architecture

## The big picture

```
Browser                             Server
┌─────────────────────────┐         ┌────────────────────────┐
│ Vue 3 + Quasar          │  REST   │ ASP.NET Core (.NET 10) │
│  ├─ Pinia stores        │ ──────► │  ├─ controllers        │
│  ├─ Pixi.js: the map    │         │  ├─ services           │
│  └─ game systems        │ SignalR │  ├─ repositories       │
│                         │ ◄─────► │  └─ real-time hub      │
└─────────────────────────┘         └───────────┬────────────┘
                                    PostgreSQL ─┤
                            Redis (optional) ───┤
                          files on the disk ────┘
```

- An action goes out over **REST**. The server checks the rights, saves, then **broadcasts** the change to the others over SignalR.
- What is not saved (pings, cursors, ruler, who is speaking) goes straight through SignalR.
- Drawing the map, vision and fog are computed in the browser, on the graphics card.

In production, an nginx container serves the front end and relays `/api`: one address, so no CORS to set up.

## The repository

| Folder | Content |
|---|---|
| `backend/Noctaris/` | The API |
| `frontend/src/` | The Vue app |
| `tests/integration/` | API and SignalR tests, in Node |
| `tests/e2e/` | Browser tests, with Playwright |
| `docs/` | This site |
| `documents/` | Design notes and project log, in French |
| `scripts/` | Checks and publishing |

## The words of the code

| In the app | In the code |
|---|---|
| World | `World` |
| Campaign | `Campaign` |
| Map | `Map` |
| Level | `MapStage`, often *stage* |
| Token | `Token` |
| GM | `GameMaster` |

## Structuring choices

- **The server decides**: rights, initiative and dice. The client only shows and asks.
- **A secret is not sent**, rather than hidden on the screen. See [Real time](/dev/realtime).
- **A game system is a module**. The rest of the app knows none of them by name.
- **The sheet is a JSON** whose shape only the system knows; everything else follows a relational schema.
- **A single API instance**. The Redis cache is optional, and the app works without it.
