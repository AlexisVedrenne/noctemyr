# Installer avec Docker

Noctaris tourne chez vous, sur un PC, un petit serveur ou un VPS. Il vous faut **Docker** avec Compose : Docker Desktop sous Windows et macOS, Docker Engine sous Linux.

## Essayer sur son ordinateur

```bash
git clone https://github.com/AlexisVedrenne/noctaris.git
cd noctaris
docker compose up -d
```

Ouvrez `http://localhost:8080`. Il n'y a rien à remplir.

Sans Git, trois fichiers suffisent dans un même dossier : `docker-compose.yml`, `Caddyfile` et, si vous changez des réglages, `.env`.

::: details Construire depuis les sources
```bash
docker compose -f docker-compose.yml -f docker-compose.build.yml up -d --build
```
Comptez quelques minutes la première fois.
:::

## Créer le compte administrateur

Au premier lancement, l'appli demande un **jeton** : ainsi, personne d'autre ne peut prendre une instance neuve. Son lien est dans les journaux :

```bash
docker compose logs api | grep setup
```

Sous PowerShell :

```powershell
docker compose logs api | Select-String setup
```

Ouvrez ce lien et créez votre compte. Tant qu'aucun compte n'existe, le jeton change à chaque redémarrage. Pour le choisir vous-même, mettez `BOOTSTRAP_TOKEN` dans `.env`.

## Jouer sur le réseau de la maison

Les autres appareils ouvrent `http://<adresse de ce PC>:8080`, par exemple `http://192.168.1.20:8080`.

Mettez cette adresse dans `.env`, pour que les liens d'invitation soient justes, puis relancez `docker compose up -d` :

```ini
PUBLIC_URL=http://192.168.1.20:8080
```

Sur une adresse `http://` autre que `localhost`, les navigateurs refusent le micro (qui parle) et l'installation de l'appli. Tout le reste marche. Pour jouer par internet : [Mettre en ligne](/fr/host/online).

## Ce qui tourne

| Conteneur | Rôle |
|---|---|
| **web** | L'appli, et le relais vers l'API |
| **api** | Le serveur |
| **db** | La base PostgreSQL |
| **caddy** | Le HTTPS, seulement en ligne |

Tout passe par une seule adresse. Vos données sont dans des volumes Docker : elles survivent aux mises à jour.

## Ensuite

[Inviter vos joueurs](/fr/host/administration), puis [préparer la première partie](/fr/play/first-game). Pensez aux [sauvegardes](/fr/host/update-and-backup).
