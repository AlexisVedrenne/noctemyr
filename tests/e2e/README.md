# Tests navigateur (Playwright)

Vérifient l'interface comme un MJ et un joueur, en parallèle, sur un backend de test. Plan et choix : `documents/feature-tests-e2e.md`.

## Lancer en local

Il faut un backend de test et un front qui l'appelle. **Jamais l'instance de dev (5270 / 9000)** : les tests créent des comptes et des campagnes.

1. Backend sur **5099**, base de test (vide ou déjà utilisée par les tests d'intégration), `Cors__AllowedOrigins=http://localhost:9100`, SMTP injoignable (`Smtp__Host=127.0.0.1`, `Smtp__Port=1`).
2. Front sur **9100**, au choix :
   - de dev : `cd frontend && API_BASE_URL=http://localhost:5099/api npx quasar dev --port 9100` ;
   - compilé : `cd frontend && API_BASE_URL=http://localhost:5099/api npx quasar build`, puis `E2E_SPA_DIR=../../frontend/dist/spa` pour les tests, qui le servent eux-mêmes.
3. Tests :

```bash
cd tests/e2e
npm ci
npx playwright install chromium   # une fois
npx playwright test                 # tout
npx playwright test smoke           # un fichier
npx playwright test --headed        # en voyant le navigateur
npm run report                      # rapport HTML (captures, traces des échecs)
npm run typecheck
```

Variables : `E2E_FRONT` (défaut `http://localhost:9100`), `E2E_API` (défaut `http://localhost:5099/api`), `E2E_SPA_DIR`.

## Écrire un test

- Importer `test` / `expect` de `fixtures/test.ts` : fixtures `gm` et `player` (pages déjà connectées, deux contextes), `data` (fabrique de données par l'API), `gmApi`, `accounts`. Un test échoue si une page lève une erreur JavaScript.
- Chaque fichier crée **ses propres** données (`data.campaign()`, `data.character()`, `data.token()`) : pas de seed commun, ordre libre, base réutilisable.
- Comptes (créés par `auth.setup.ts`, mot de passe `Test-Password-123!`) : `admin` (SuperAdmin, le même que les tests d'intégration), `e2e-mj` (propriétaire des univers créés), `e2e-joueur`.
- Sélecteurs : rôle et nom accessible d'abord (`getByRole('button', { name: 'Acteurs' })`), classes à défaut. L'interface est en français (`locale` `fr-FR`).
- Attendre avec `expect(...)` (il réessaie), pas avec des pauses fixes.
- Cas d'erreur : `page.route((u) => u.pathname.endsWith('/api/...'), (r) => r.fulfill(serverError))` (`fixtures/helpers.ts`). Reconnaître une route **à son chemin** : beaucoup portent `?campaignId=`.
- État que l'écran ne montre pas (canvas Pixi) : `pinia(page, 's.token.tokens.length')`.
