# Tests

Two families, both running against a real server and a real database.

| Suite | Checks |
|---|---|
| `access-control.mjs` | Rights, route by route and on SignalR |
| `token-sheet.mjs` | Sheets per token, encounters, export and import |
| `snapshot-cache.mjs` | The cache of the levels, with Redis |
| `services.mjs` | Accounts, chat, game systems, weather… |
| `shared-characters.mjs` | Shared characters |
| `signup.mjs` | Open registration, mails included |
| `storage.mjs` | Space per account |
| `messages.mjs` | The texts of the server, in French and in English |
| `demo.mjs`, `tests/e2e/demo/` | The [demo mode](/dev/server#demo-mode), on an API of its own (see the head of the file) |
| `tests/unit/room-outline.mjs` | The shape of a room from its walls, without a server |
| `tests/e2e/` | The app in a browser, GM and player together |

## Getting ready

::: danger Never on real data
The suites create and delete accounts. Give them an **empty** database.
:::

Start a separate API, on port 5099:

```bash
export ConnectionStrings__DefaultConnection="Host=localhost;Port=5432;Database=noctemyr_test;Username=dev;Password=dev"
export ASPNETCORE_URLS=http://localhost:5099
export Bootstrap__Token=bootstrap
export Smtp__Host=127.0.0.1 Smtp__Port=2525 Smtp__UseSsl=false Smtp__Username=
export Proxy__TrustForwardedHeaders=true
export Cors__AllowedOrigins=http://localhost:9100
```

No mail leaves the machine: one suite opens a fake mail server on port 2525.

## Integration

In this order, on the same API:

```bash
for s in access-control token-sheet snapshot-cache services shared-characters signup storage; do
  node tests/integration/$s.mjs
done
```

Signing in is limited to 5 attempts per minute: wait a minute between two runs. The suites wait by themselves when they need to.

## Browser

Build the front end with `API_BASE_URL=/api` in a `.env` file, like the Docker images (the test server passes `/api` on to port 5099), then:

```bash
cd tests/e2e
npm ci && npx playwright install chromium
E2E_SPA_DIR=../../frontend/dist/spa npx playwright test
```

A single file: `npx playwright test game -g "combat"`. The [instructions](https://github.com/AlexisVedrenne/noctemyr/blob/HEAD/tests/e2e/README.md) describe the tools provided: GM and player pages already signed in, data created through the API.

## Writing a test

- Look for elements by **role and accessible name**, as a person would. A button you cannot find that way cannot be found by a screen reader either.
- No fixed pause: `expect` retries by itself.
- Check that it fails without your fix.

## Continuous integration

A pull request runs a short check: sizes, types, lint, build. The long suites are started by hand in the **Actions** tab: run them at home first.
