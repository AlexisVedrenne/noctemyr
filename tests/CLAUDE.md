# Tests

Ce que couvre chaque suite : `documents/architecture/tests.md`. Écrire un test navigateur : `tests/e2e/README.md`.

## Règles

- API de test sur **5099**, front de test sur **9100**. Jamais l'instance de développement (5270 / 9000).
- Si l'API de développement tourne, compiler ailleurs : `dotnet build -o <dossier temporaire>`.
- `Bootstrap__Token=bootstrap`, `Smtp__Host=127.0.0.1`, `Smtp__Port=2525`, `Smtp__UseSsl=false`, `Smtp__Username=` (vide), `Proxy__TrustForwardedHeaders=true` : aucun mail ne sort de la machine. `shared/mailbox.mjs` écoute sur 2525 et lit les mails (`signup.mjs`, `signup.spec.ts`).
- Attendre 70 s entre deux séries qui se connectent (5 connexions par minute).
- N'arrêter que les processus lancés pour les tests.

## Sans serveur

`node tests/unit/room-outline.mjs` : 28 (forme d'une pièce d'après ses murs, `composables/map/roomOutline.ts`).

## Intégration

Sur une **base vide**, dans cet ordre, sur la même API :

| Suite | Attendu |
|---|---|
| `access-control.mjs` | 221 |
| `token-sheet.mjs` | 44 |
| `snapshot-cache.mjs` (avec Redis) | 10 PASS |
| `services.mjs` | 465 |
| `shared-characters.mjs` | 57 |
| `signup.mjs` (faux serveur mail) | 31 |
| `storage.mjs` | 37 |
| `sight.mjs` (seule, ou n'importe quand après la première) | 21 |
| `messages.mjs` (seule, ou n'importe quand après la première) | 22 |
| `quick-actions.mjs` (seule, ou n'importe quand après la première) | 28 |

Mode démo : `demo.mjs` (41) et `playwright.demo.config.ts` (6), chacun sur une API à part lancée avec `Demo__Enabled=true` ; réglages en tête de `demo.mjs`.

## Navigateur

- Front compilé avec `API_BASE_URL=/api` (comme les images Docker ; `serve.mjs` relaie vers 5099) dans un fichier `.env*` : Quasar ignore la variable du shell. Une adresse complète cache les défauts d'adresse relative.
- `cd tests/e2e && E2E_SPA_DIR=../../frontend/dist/spa npx playwright test <fichier> -g "<nom>"`
- **`door.spec.ts` fait partie de chaque série.**
- Attendu en entier : 122 passent, aucun ignoré.
- Actions d'une ligne du panneau Acteurs : `rowAction(page, 'Aria', 'Configurer')` (elles n'apparaissent qu'au survol).

## CI

Rien ne tourne à un push (quota GitHub). Pull request : contrôle court. Tests longs : bouton « Run workflow » de l'onglet Actions. Donc lancer les suites **en local** avant de livrer.
- Cibler par rôle et nom accessible, puis par classe stable. Pas de pause fixe : `expect` réessaie.
- Intercepter une route par son chemin (`u.pathname.endsWith(...)`) : beaucoup portent `?campaignId=`.
