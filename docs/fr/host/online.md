# Mettre en ligne

Pour jouer par internet, il faut un nom de domaine et du HTTPS. Noctemyr s'occupe du certificat.

## Avec un nom de domaine

1. Un domaine ou sous-domaine, par exemple `jdr.exemple.fr`, avec un enregistrement DNS **A** vers l'adresse IP publique de la machine.
2. Les ports **80** et **443** ouverts : redirection de ports sur une box, pare-feu sur un VPS.
3. Un fichier `.env` à côté de `docker-compose.yml` :

   ```ini
   DOMAIN=jdr.exemple.fr
   COMPOSE_PROFILES=https
   POSTGRES_PASSWORD=un-long-mot-de-passe-aleatoire
   NOCTARIS_BIND=127.0.0.1
   ```

4. `docker compose up -d`.

Caddy obtient le certificat Let's Encrypt en une minute, puis le renouvelle seul. `NOCTARIS_BIND=127.0.0.1` ferme le port 8080 vers l'extérieur.

::: warning Le mot de passe de la base
Il est lu **à la création de la base** : mettez-le avant le tout premier démarrage. Avec `DOMAIN` et sans mot de passe, le serveur refuse de démarrer.
:::

## Derrière votre propre proxy

Vous avez déjà Traefik, Nginx Proxy Manager ou Caddy :

- laissez `COMPOSE_PROFILES` vide ;
- mettez `NOCTARIS_BIND=127.0.0.1`, ou un réseau Docker commun ;
- dirigez le proxy vers le conteneur **web**, port 80 (ou `localhost:8080`) ;
- laissez passer les **WebSockets** sur `/api/hubs/` ;
- mettez `DOMAIN` ou `PUBLIC_URL`, pour les liens.

Si votre proxy limite la taille des envois, montez-la à 200 Mo au moins pour les cartes.

## Quelle machine ?

Pour une table, un petit VPS suffit : le serveur transmet des messages, le dessin de la carte se fait dans le navigateur des joueurs. C'est surtout le **disque** qui compte, pour vos images. Voir [l'espace des comptes](/fr/host/administration#l-espace-des-comptes).
