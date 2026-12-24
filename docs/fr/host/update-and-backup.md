# Mettre à jour et sauvegarder

## Sauvegarder

Tout est dans des volumes Docker :

| Volume | Contenu |
|---|---|
| `postgres_data` | La base : comptes, campagnes, fiches |
| `api_uploads` | Les images et les sons |
| `api_data` | La clé qui signe les connexions |

```bash
docker compose exec db pg_dump -U noctaris noctaris > noctemyr-$(date +%F).sql
docker run --rm -v <projet>_api_uploads:/data -v "$PWD":/backup alpine tar czf /backup/uploads.tgz -C /data .
```

`<projet>` est le nom du dossier. `docker volume ls` donne le nom exact.

Gardez les deux fichiers ensemble, **ailleurs que sur cette machine**. Une base sans ses images, ou l'inverse, ne sert pas à grand-chose.

## Restaurer

Sur une instance neuve, avant d'y créer un compte :

```bash
docker compose up -d db
docker compose exec -T db psql -U noctaris noctaris < noctemyr-2026-12-23.sql
docker run --rm -v <projet>_api_uploads:/data -v "$PWD":/backup alpine tar xzf /backup/uploads.tgz -C /data
docker compose up -d
```

Essayez une fois avant d'en avoir besoin.

## Mettre à jour

```bash
docker compose pull && docker compose up -d
```

1. **Sauvegardez d'abord.** La base se met à jour toute seule au démarrage, et on ne revient pas en arrière sans sauvegarde.
2. Évitez de le faire pendant une partie : la coupure dure quelques secondes.
3. Si `.env` contient `NOCTEMYR_VERSION`, changez le numéro.
4. Vérifiez avec `docker compose ps` que tout est `healthy`.

Depuis les sources : `git pull`, puis la commande avec `docker-compose.build.yml`.

`docker image prune` supprime ensuite les anciennes images.

::: danger N'ajoutez pas -v
`docker compose down -v` et `docker volume prune` effacent vos données.
:::

## Venir de Noctaris

Noctemyr s'appelait Noctaris. Pour une instance déjà en place :

1. [Sauvegardez](#sauvegarder).
2. Remplacez `docker-compose.yml` par le nouveau. **Gardez le même dossier, avec le même nom** : Docker en tire le nom des volumes, et un autre dossier repartirait d'une instance vide.
3. Gardez votre `.env` : les réglages `NOCTARIS_…` marchent toujours. Un numéro dans `NOCTARIS_VERSION` doit exister sous le nouveau nom, à partir de `0.2.0`.
4. `docker compose pull && docker compose up -d`.

La base garde `noctaris` comme nom et comme utilisateur : ne les changez pas. Comptes, campagnes et connexions sont conservés.

## Les numéros de version

`0.2.1` se lit majeur, mineur, correctif. Un correctif répare, un mineur ajoute. Avant `1.0`, un mineur peut demander un changement dans vos réglages : lisez les notes de version.
