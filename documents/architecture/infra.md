# Infra et déploiement

> Images Docker, auto-hébergement. Guides : `docs/fr/host/` et `docs/en/host/`. Repris de l'ancien `CLAUDE.md` le 23 déc. 2026 ; si le code dit autre chose, le code a raison et ce fichier est à corriger.

## Auto-hébergement

**Infra (auto-hébergement, lot 8, 23 déc. 2026)** : `docker-compose.yml` = images `ghcr.io/alexisvedrenne/noctemyr-api` / `noctemyr-web` (publiées à la main par `scripts/docker-publish.sh <version>`, qui crée aussi la release GitHub par `scripts/github-release.sh`, amd64 + arm64, tant que la CI est coupée) ; `docker-compose.build.yml` = compiler depuis les sources. **Une seule adresse** : le conteneur `web` (nginx, gabarit `frontend/nginx.conf`) sert l'appli et relaie `/api` + WebSockets `/api/hubs/` vers `api:8080` ; le front est compilé avec `API_BASE_URL=/api` (jamais d'adresse en dur dans une image). Local = `docker compose up -d` → `http://localhost:8080`, rien à remplir ; en ligne = `.env` `DOMAIN` + `COMPOSE_PROFILES=https` (Caddy, `Caddyfile`) + `POSTGRES_PASSWORD` obligatoire (`SelfHosting.EnsureSafeDeployment` refuse de démarrer sinon). Serveur (`Helpers/SelfHosting.cs`) : `JwtKey` absente = tirée au 1er démarrage dans `data/jwt.key` (volume `api_data`), adresse publique `Deploy:PublicUrl` → sinon `https://Deploy:Domain` → sinon `http://localhost:Deploy:Port` (fixe `FrontendUrl` et CORS) ; `Proxy:TrustForwardedHeaders` = vraie IP du joueur derrière le proxy (sinon la limite de connexions était commune à tous), clés DataProtection dans `data/keys`, pas de redirection HTTPS ; `GET /api/health` (healthchecks) ; **sans SMTP** (`IEmailService.IsConfigured`) les liens de mot de passe oublié sont écrits dans les journaux. Redis (`COMPOSE_PROFILES=redis`) et SMTP facultatifs. Guides : `docs/en/host/` (EN) / `docs/fr/host/` (FR). Volumes gardés : `postgres_data`, `api_uploads`. `*.sh` en LF (`.gitattributes`).

## Site de documentation

`noctemyr.com` depuis le 26 déc. 2026 (d'abord `docs.noctemyr.com`, qui redirige) ; l'appli du projet est sur `app.noctemyr.com` (`docs/.vitepress/site.ts`). L'appli occupait `noctemyr.com` : `docs/public/sw.js` vide celle gardée par les appareils, un script de l'en-tête renvoie les anciens liens `/#/…`. Image `noctemyr-docs` (`docs/Dockerfile`, contexte = racine du dépôt, nginx), publiée par `scripts/docker-publish.sh docs`. Service `docs` dans `docker-compose.docs.yml`, à part pour ne pas l'imposer aux hébergeurs ; ajouté sur le serveur du projet par `COMPOSE_FILE` dans `.env`, adresse dans `Caddyfile.local`.

## Avant le lot 8

**Déploiement :**
- Guide Debian historique supprimé du dépôt ; déploiement actuel : `docs/fr/host/` (site de doc, déc. 2026)
- systemd service + Nginx reverse proxy + Let's Encrypt + bootstrap


## Open source

- **Open source (déc. 2026, en cours, rien de publié)** — décidé : **AGPL-3.0-or-later**, contributions par **DCO** (`Signed-off-by`), historique gardé mais nettoyé sur une copie au moment de publier (secrets + email de l'auteur). Fait : `LICENSE`, `README.md` anglais + `README.fr.md`, `CONTRIBUTING.md` (conventions, DCO, règles IA), `CODE_OF_CONDUCT.md`, `SECURITY.md`, `NOTICE.md`, modèles d'issues / PR ; `.env.local-docker` (vrai mot de passe SMTP) n'est plus suivi. AutoMapper remplacé par Mapperly (18 déc. 2026). **Bloquant avant publication** : origine et licence des sons de `public/sounds/`, nettoyage de l'historique au moment de publier (premier compte protégé par un jeton depuis le 18 déc. 2026). Ne jamais réintroduire de dépendance sous licence non compatible AGPL.

## Pages légales et journaux

- `docs/{fr,en}/legal/` : mentions légales et confidentialité **du serveur du projet seulement**. L'appli n'y renvoie jamais d'elle-même : les liens viennent de `LEGAL_URL` / `PRIVACY_URL` (`_FR` pour le français), servis par `GET /api/instance/links` et affichés dans « À propos » et sur la page de démo.
- **Tenir la page de confidentialité à jour** : toute nouvelle donnée personnelle, tout service tiers ou toute durée changée s'y écrit, dans les deux langues.
- nginx n'enregistre pas les visites (`access_log off`) ; journaux Docker limités à 2 × 5 Mo par conteneur. Ne pas ajouter `log` au `Caddyfile` sans changer la page.
