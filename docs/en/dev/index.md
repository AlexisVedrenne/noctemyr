# Run the project

Noctemyr is a .NET API, a Vue front end and a PostgreSQL database. This page takes you from the repository to an app running on your machine.

## You need

- the **.NET 10** SDK;
- **Node.js 24**;
- **Docker**, for the database;
- the EF Core tool: `dotnet tool install --global dotnet-ef`.

## The database

```bash
docker run -d --name noctaris-dev-db \
  -e POSTGRES_USER=dev -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=noctaris_dev \
  -p 5432:5432 postgres:17-alpine
```

## The server

Secrets stay out of the repository, in `user-secrets`:

```bash
cd backend/Noctaris
dotnet user-secrets set JwtKey "<64 random characters, or more>"
dotnet user-secrets set ConnectionStrings:DefaultConnection "Host=localhost;Port=5432;Database=noctaris_dev;Username=dev;Password=dev"
dotnet run
```

Migrations are applied on startup. On an empty database, the logs show a `…/setup?token=…` link: open it to create the administrator account.

## The front end

```bash
cd frontend
npm ci
echo "API_BASE_URL=http://localhost:5270/api" > .env
npx quasar dev
```

The app opens on `http://localhost:9000`. Quasar only reads `API_BASE_URL` from a `.env` file, not from the terminal.

## Before a pull request

```bash
cd frontend && npx vue-tsc --noEmit && npm run lint
cd backend/Noctaris && dotnet build
node scripts/check-file-size.mjs
```

Then the [tests](/dev/tests), and the rules of [CONTRIBUTING.md](https://github.com/AlexisVedrenne/noctaris/blob/HEAD/CONTRIBUTING.md), including the sign-off with `git commit -s`.

## Where to enter the code

- [Add a game system](/dev/game-system): a folder of your own, without touching the rest. The best start.
- [Translate](/dev/translation).
- [Architecture](/dev/architecture), for the big picture.
