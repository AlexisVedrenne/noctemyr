# Tests

Deux familles, qui tournent contre un vrai serveur et une vraie base.

| Suite | Vérifie |
|---|---|
| `access-control.mjs` | Les droits, route par route et sur SignalR |
| `token-sheet.mjs` | Fiches par jeton, rencontres, export et import |
| `snapshot-cache.mjs` | Le cache des niveaux, avec Redis |
| `services.mjs` | Comptes, chat, systèmes de jeu, météo… |
| `shared-characters.mjs` | Les personnages partagés |
| `signup.mjs` | L'inscription libre, mails compris |
| `storage.mjs` | L'espace par compte |
| `messages.mjs` | Les textes du serveur, en français et en anglais |
| `demo.mjs`, `tests/e2e/demo/` | Le [mode démo](/fr/dev/server#le-mode-demo), sur une API à part (voir l'en-tête du fichier) |
| `tests/unit/room-outline.mjs` | La forme d'une pièce d'après ses murs, sans serveur |
| `tests/e2e/` | L'appli dans un navigateur, MJ et joueur ensemble |

## Préparer

::: danger Jamais sur de vraies données
Les suites créent et suppriment des comptes. Donnez-leur une base **vide**.
:::

Lancez une API à part, sur le port 5099 :

```bash
export ConnectionStrings__DefaultConnection="Host=localhost;Port=5432;Database=noctemyr_test;Username=dev;Password=dev"
export ASPNETCORE_URLS=http://localhost:5099
export Bootstrap__Token=bootstrap
export Smtp__Host=127.0.0.1 Smtp__Port=2525 Smtp__UseSsl=false Smtp__Username=
export Proxy__TrustForwardedHeaders=true
export Cors__AllowedOrigins=http://localhost:9100
```

Aucun mail ne sort de la machine : une suite ouvre un faux serveur mail sur le port 2525.

## Intégration

Dans cet ordre, sur la même API :

```bash
for s in access-control token-sheet snapshot-cache services shared-characters signup storage; do
  node tests/integration/$s.mjs
done
```

La connexion est limitée à 5 essais par minute : attendez une minute entre deux séries. Les suites patientent d'elles-mêmes si besoin.

## Navigateur

Compilez le front avec `API_BASE_URL=/api` dans un fichier `.env`, comme les images Docker (le serveur des tests relaie `/api` vers le port 5099), puis :

```bash
cd tests/e2e
npm ci && npx playwright install chromium
E2E_SPA_DIR=../../frontend/dist/spa npx playwright test
```

Un seul fichier : `npx playwright test game -g "combat"`. Le [mode d'emploi](https://github.com/AlexisVedrenne/noctemyr/blob/HEAD/tests/e2e/README.md) détaille les outils fournis : pages du MJ et du joueur déjà connectées, données créées par l'API.

## Écrire un test

- Cherchez par **rôle et nom accessible**, comme une personne le ferait. Un bouton introuvable ainsi l'est aussi pour un lecteur d'écran.
- Pas de pause fixe : `expect` réessaie tout seul.
- Vérifiez qu'il échoue sans votre correction.

## Intégration continue

Une pull request lance un contrôle court : tailles, types, lint, compilation. Les suites longues se lancent à la main dans l'onglet **Actions** : lancez-les d'abord chez vous.
