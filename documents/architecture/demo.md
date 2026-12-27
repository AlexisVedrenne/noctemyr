# Mode démo

> Une table par visiteur, sans compte, effacée après 3 heures. Lot 1 (mode démo dans l'appli) fait le 27 déc. 2026 ; restent le service qui prépare les tables et la mise en ligne.

## Serveur (`Services/Demo/`)

- **Réglages** (`DemoOptions`, éteint par défaut) : `Demo:Enabled`, `Demo:TableMinutes` (180), `Demo:MaxTables` (40), `Demo:StartsPerHour` (3 par adresse ; une connexion IPv6 compte par /64).
- **Préparer une table** (SuperAdmin) : `POST auth/register` avec une adresse `@demo.invalid`, `POST demo/session` (session de préparation, sans passer par la limite de connexions), campagne créée par l'API, puis `POST demo/tables`. Tout est dans `docs/demo/table.mjs`, avec la campagne d'exemple. `GET demo/tables` dit combien il en reste par langue.
- **Donner une table** : `POST demo/start { language }` rend les deux sessions (MJ et joueur) et une durée en secondes (l'horloge du visiteur peut être fausse). 409 = plus de table, 429 = trop de tables pour cette adresse ; un 409 ne compte pas.
- **Refus** : `[NotInDemo]` (403) sur les envois, l'import, les ajouts de joueur, les invitations, le profil, le mot de passe, l'inscription. Passent : le SuperAdmin et les sessions de préparation (revendication `demo-setup`, jamais donnée à un visiteur). Vérifié avant de lire le corps de la requête.
- **Effacement** (`DemoCleanup`, toutes les 30 s) : comptes de la table, donc univers, campagnes et fichiers. Les tables ne sont connues qu'en mémoire : après un redémarrage, tous les comptes `@demo.invalid` partent. Ceux d'une préparation ratée partent après 15 minutes. **Aucun autre compte n'est jamais effacé.**

## Front

- `plugin/demoSession.ts` : la table est commune aux onglets (`localStorage`), la place est propre à l'onglet (`sessionStorage`). `plugin/localStorage.getSession()` rend la session de la place. `?seat=player` dans l'adresse choisit la place, lu avant tout le reste.
- Fin d'une table (`endDemo`) : tous les onglets reviennent à `/demo`, qui le dit. Une réponse 401 en retard passe par là aussi (`isDemoVisit`), jamais par la page de connexion.
- Ouvrir une table recharge la page : la connexion temps réel garde sinon l'ancienne session.
- `DemoBar` (`App.vue`, chargé seulement s'il y a une table) : temps restant, place du joueur, liste « Quoi essayer » (`DemoGuideDialog`), installation.
- `/demo` (`pages/demo/DemoPage.vue`) remplace la page de connexion ; l'administrateur entre par `/#/?admin`.

## Tests

`tests/integration/demo.mjs`, `tests/e2e/demo/` : voir `tests.md`.
