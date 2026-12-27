# The server

`backend/Noctaris/`: ASP.NET Core on .NET 10, EF Core and PostgreSQL.

## Layers

```
Controllers/   check the access, one per resource
Services/      business rules, one folder per domain
Repositories/  data access
Entities/      EF entities, by domain (single namespace: Noctaris.Entities)
Data/Model/    relations and columns, one file per domain
DTOs/          what comes in and goes out
Mappers/       mappings generated at build time (Mapperly)
Hubs/          the SignalR hub
GameSystems/   the game systems
```

::: warning A broadcast DTO comes from a fully loaded entity
A collection that was not loaded becomes an empty list, which the client takes for the truth: it then erases its data.
:::

## Errors

`AppException(message, code)` goes up to `GlobalExceptionHandler`, which answers `{ "message": "…" }`, translated if the client asks for English. Any other exception becomes a 500 without details, and its trace goes to the logs.

## Media

`Services/Media/` and `Services/Storage/`.

- Files are in `uploads/`, the database keeps their path.
- An image is re-encoded with SkiaSharp (its metadata is dropped), and gets a 400 px thumbnail.
- Allowed types: `Helpers/MediaTypes.cs`. Never HTML or SVG, which can carry a script.
- Each file counts for the account that uploads it. **A new way to upload** must carry `[UploadRoom]`, then go through `IAccountStorage`: lock, then check the real size.
- Deleting a world, a campaign, a map or a character goes through `IMediaCleanup`, which also deletes its files.

## The cache

Opening a level asks for its tokens, walls and lights at once: this is a **snapshot**. With Redis it is kept; any change to its content must invalidate it. Most of the time, the broadcast takes care of it.

## Configuration

`appsettings.json`, environment variables (`Smtp__Host`) and `user-secrets`. `Helpers/SelfHosting.cs` adapts all of it to Docker: key drawn at the first start, public address, refusal to start online with the default password.

## Demo mode

`Demo__Enabled=true` turns an instance into a public demo: each visitor gets a table of their own, without an account, deleted after `Demo__TableMinutes` (180). **Never on an instance where real people play**: file uploads and invitations are refused to everyone there.

- `Services/Demo/`. The tables are prepared in advance by the administrator of the demo (`docs/demo/keeper.mjs`, which keeps a few ready), then handed out by `POST /api/demo/start`.
- `[NotInDemo]` on a route refuses it to visitors. **Put it on any new route** that uploads a file, links two accounts or changes an account.
- The cleanup only deletes accounts whose address ends with `@demo.invalid`.
- Limits: `Demo__MaxTables` open tables (40), `Demo__StartsPerHour` per address (3), and a cap on what a visitor writes (`DemoLimits`). A table whose pages are all closed goes after `Demo__IdleMinutes` (30).
- `docker-compose.demo.yml` runs all of it next to an instance; its settings are at the head of the file.
