# Lancer le projet

Noctemyr, c'est une API .NET, un front Vue et une base PostgreSQL. Cette page vous mène du dépôt à une appli qui tourne sur votre machine.

## Il vous faut

- le SDK **.NET 10** ;
- **Node.js 24** ;
- **Docker**, pour la base ;
- l'outil d'EF Core : `dotnet tool install --global dotnet-ef`.

## La base

```bash
docker run -d --name noctaris-dev-db \
  -e POSTGRES_USER=dev -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=noctaris_dev \
  -p 5432:5432 postgres:17-alpine
```

## Le serveur

Les secrets restent hors du dépôt, dans les `user-secrets` :

```bash
cd backend/Noctaris
dotnet user-secrets set JwtKey "<64 caractères au hasard, ou plus>"
dotnet user-secrets set ConnectionStrings:DefaultConnection "Host=localhost;Port=5432;Database=noctaris_dev;Username=dev;Password=dev"
dotnet run
```

Les migrations s'appliquent au démarrage. Sur une base vide, les journaux affichent un lien `…/setup?token=…` : ouvrez-le pour créer le compte administrateur.

## Le front

```bash
cd frontend
npm ci
echo "API_BASE_URL=http://localhost:5270/api" > .env
npx quasar dev
```

L'appli s'ouvre sur `http://localhost:9000`. Quasar ne lit `API_BASE_URL` que dans un fichier `.env`, pas dans le terminal.

## Avant une pull request

```bash
cd frontend && npx vue-tsc --noEmit && npm run lint
cd backend/Noctaris && dotnet build
node scripts/check-file-size.mjs
```

Puis les [tests](/fr/dev/tests), et les règles de [CONTRIBUTING.md](https://github.com/AlexisVedrenne/noctaris/blob/HEAD/CONTRIBUTING.md), dont la signature `git commit -s`.

## Par où entrer dans le code

- [Ajouter un système de jeu](/fr/dev/game-system) : un dossier à vous, sans toucher au reste. Le meilleur début.
- [Traduire](/fr/dev/translation).
- [Architecture](/fr/dev/architecture), pour la vue d'ensemble.
