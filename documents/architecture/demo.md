# Mode démo

> Une table par visiteur, sans compte, effacée après 3 heures. Lots 1 (mode démo dans l'appli) et 2 (préparation des tables, limites, charge) faits, puis mise en ligne vérifiée, le 27 déc. 2026.

## Serveur (`Services/Demo/`)

- **Réglages** (`DemoOptions`, éteint par défaut) : `Demo:Enabled`, `Demo:TableMinutes` (180), `Demo:IdleMinutes` (30), `Demo:MaxTables` (40), `Demo:StartsPerHour` (3 par adresse ; une connexion IPv6 compte par /64).
- **Préparer une table** (SuperAdmin) : `POST auth/register` avec une adresse `@demo.invalid`, `POST demo/session` (session de préparation, sans passer par la limite de connexions), campagne créée par l'API, puis `POST demo/tables`. Tout est dans `docs/demo/table.mjs`, avec la campagne d'exemple. `GET demo/tables` dit combien il en reste par langue.
- **Donner une table** : `POST demo/start { language }` rend les deux sessions (MJ et joueur) et une durée en secondes (l'horloge du visiteur peut être fausse). 409 = plus de table, 429 = trop de tables pour cette adresse ; un 409 ne compte pas.
- **Refus** : `[NotInDemo]` (403) sur les envois, l'import, les ajouts de joueur, les invitations, le profil, le mot de passe, l'inscription. Passent : le SuperAdmin et les sessions de préparation (revendication `demo-setup`, jamais donnée à un visiteur). Vérifié avant de lire le corps de la requête.
- **Table abandonnée** : chaque page ouverte envoie `POST demo/alive` toutes les minutes ; sans nouvelles pendant `IdleMinutes`, la table est effacée. Sinon un visiteur de 5 minutes bloquerait une place 3 heures.
- **Écritures** (`DemoLimits`, après l'authentification, lectures non comptées) : par compte visiteur, 150 d'un coup puis 5 par seconde, 2 Mo par requête (413), 40 Mo en tout (429).
- **Effacement** (`DemoCleanup`, toutes les 30 s) : comptes de la table, donc univers, campagnes et fichiers. Les tables ne sont connues qu'en mémoire : après un redémarrage, tous les comptes `@demo.invalid` partent. Ceux d'une préparation ratée partent après 15 minutes. **Aucun autre compte n'est jamais effacé.**

## Préparation des tables (`docs/demo/keeper.mjs`)

Petit service Node sans dépendance (image `noctemyr-demo`, `scripts/docker-publish.sh demo`). Il crée le compte administrateur sur une base neuve, regarde la réserve toutes les 3 s et prépare ce qui manque, une table à la fois, d'abord dans la langue la plus dégarnie (`DEMO_READY_FR`, `DEMO_READY_EN`, 5 chacune). En cas d'échec (API qui redémarre, disque plein), il se reconnecte après 5, 15 puis 60 s.

## Docker (`docker-compose.demo.yml`)

Un projet Compose à part. Services nommés `demo-…` **exprès** : ils partagent le réseau de Caddy avec la vraie instance, où `web` et `api` répondent déjà. Aucun volume nommé, base sans écriture sûre (`fsync=off`) : rien n'est à garder. Mémoire et processeur plafonnés.

Sur le serveur du projet : dossier `~/projet/noctemyr-demo`, `demo.noctemyr.com`, 40 tables et 0,8 processeur (2 processeurs partagés), `DEMO_NETWORK=noctaris_default`, bloc `demo.noctemyr.com` dans `Caddyfile.local` avec `X-Robots-Tag: noindex`.

## Charge (`tests/load/demo.mjs`, 27 déc. 2026)

PC de l'auteur, API limitée à 1 processeur et 768 Mo. Table prête en 2 à 2,5 s. **100 tables jouées en même temps** (200 connexions, curseurs, jetons, dés) : médiane 19 ms, 95 % sous 37 ms, environ 50 % d'un processeur, 300 Mo pour l'API, 125 Mo pour la base. 40 tables pendant que le service en prépare d'autres : 95 % sous 96 ms, processeur presque plein. Une table = environ 0,8 Mo d'images. Tout effacer après un redémarrage : environ 1 s par table. Plafond du fichier Docker : 80 ; à revoir sur le serveur réel.

## Front

- `plugin/demoSession.ts` : la table est commune aux onglets (`localStorage`), la place est propre à l'onglet (`sessionStorage`). `plugin/localStorage.getSession()` rend la session de la place. `?seat=player` dans l'adresse choisit la place, lu avant tout le reste.
- Fin d'une table (`endDemo`) : tous les onglets reviennent à `/demo`, qui le dit. Une réponse 401 en retard passe par là aussi (`isDemoVisit`), jamais par la page de connexion.
- Ouvrir une table recharge la page : la connexion temps réel garde sinon l'ancienne session.
- `DemoBar` (`App.vue`, chargé seulement s'il y a une table) : temps restant, place du joueur, liste « Quoi essayer » (`DemoGuideDialog`), installation.
- La table d'exemple est en 5E (`SAMPLE_SYSTEM`, la clé de `docs/demo/seed.mjs`) : `DemoSystems.vue` nomme les autres systèmes dans la liste, `/demo` les annonce. Le menu et la page de fin mènent à la partie « Et après la démo ? » de l'accueil du site (ancre `#after-the-demo`, la même dans les deux langues).
- `/demo` (`pages/demo/DemoPage.vue`) remplace la page de connexion ; l'administrateur entre par `/#/?admin`.

## Tests

`tests/integration/demo.mjs`, `tests/e2e/demo/`, `tests/load/demo.mjs` : voir `tests.md`.
