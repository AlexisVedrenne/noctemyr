# Réglages

Les réglages vont dans un fichier `.env`, à côté de `docker-compose.yml`. Partez de [`.env.example`](https://github.com/AlexisVedrenne/noctemyr/blob/HEAD/.env.example). Aucun n'est obligatoire en local. Appliquez-les avec `docker compose up -d`.

## Adresse

| Réglage | Par défaut | Rôle |
|---|---|---|
| `NOCTEMYR_PORT` | `8080` | Port de l'appli sur la machine |
| `NOCTEMYR_BIND` | `0.0.0.0` | Qui peut y accéder. `127.0.0.1` : cette machine seulement |
| `DOMAIN` | — | Nom de domaine |
| `COMPOSE_PROFILES` | — | `https` pour Caddy, `redis` pour le cache, `https,redis` pour les deux |
| `PUBLIC_URL` | selon `DOMAIN` | Adresse écrite dans les liens, si elle est différente |

## Base et secrets

| Réglage | Par défaut | Rôle |
|---|---|---|
| `POSTGRES_PASSWORD` | `noctaris` | Mot de passe de la base. **Obligatoire en ligne**, lu à la création de la base |
| `POSTGRES_USER`, `POSTGRES_DB` | `noctaris` | Utilisateur et nom de la base |
| `JWT_KEY` | tirée au sort | Clé qui signe les connexions. Gardée dans le volume `api_data` |
| `BOOTSTRAP_TOKEN` | tiré au sort | Jeton du premier compte |

## Mails

Facultatifs. Sans eux, les invitations donnent un lien à transmettre, et les liens de mot de passe oublié sont écrits dans les journaux :

```bash
docker compose logs api | grep "Password reset"
```

| Réglage | Par défaut | Rôle |
|---|---|---|
| `SMTP_HOST` | — | Serveur d'envoi |
| `SMTP_PORT` | `465` | Port |
| `SMTP_USE_SSL` | `true` | `true` pour le port 465, `false` pour le port 587 (la connexion est alors chiffrée si le serveur le propose) |
| `SMTP_USERNAME`, `SMTP_PASSWORD` | — | Identifiants |
| `SMTP_FROM_ADDRESS`, `SMTP_FROM_NAME` | — | Expéditeur |

L'[inscription libre](/fr/host/administration#l-inscription-libre) demande un serveur mail.

## Pages légales

Si votre instance est ouverte à d'autres personnes, vous devez dire qui la tient et ce qu'elle garde. Donnez l'adresse de vos pages : la page **À propos** y mène.

| Réglage | Par défaut | Rôle |
|---|---|---|
| `LEGAL_URL`, `PRIVACY_URL` | — | Mentions légales et confidentialité |
| `LEGAL_URL_FR`, `PRIVACY_URL_FR` | les mêmes | Leur version française |

## Disque, cache, version

| Réglage | Par défaut | Rôle |
|---|---|---|
| `STORAGE_RESERVE_MB` | `2048` | Espace gardé libre, en Mo. En dessous, les envois sont refusés pour que la base continue de fonctionner |
| `REDIS_URL` | — | `redis:6379` avec le profil `redis`. Accélère les changements de niveau sur les grandes tables |
| `NOCTEMYR_VERSION` | `latest` | Une version fixe, par exemple `0.2.0` |
| `NOCTEMYR_IMAGE_PREFIX` | `ghcr.io/alexisvedrenne` | Un autre registre, pour un fork |
