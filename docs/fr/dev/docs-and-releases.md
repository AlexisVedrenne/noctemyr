# Doc et versions

## Ce site

Il est dans `docs/`, avec [VitePress](https://vitepress.dev/). `docs/fr/` et `docs/en/` ont **les mêmes fichiers**.

```bash
cd docs
npm ci
npm run dev      # http://localhost:5173
npm run build    # vérifie puis compile
```

Pour ajouter une page : un fichier dans chaque langue, puis une ligne dans `.vitepress/sidebar.ts`. La compilation échoue s'il manque une langue, une capture, ou si un lien est mort.

Les règles des systèmes de jeu ne sont pas recopiées : les pages lisent `frontend/src/game-systems/<clé>/rules.<langue>.md`.

## Les captures d'écran

Elles sont prises par un script, sur une campagne d'exemple. Dans une page :

```md
<Shot name="combat" alt="Ce que montre l'image" />
```

L'interface a changé ? On relance le script :

1. Une API sur le port 5099 avec une base **vide**, comme pour les [tests](/fr/dev/tests), et le front compilé servi sur 9100.
2. `node docs/demo/shots.mjs fr`, puis une base vide à nouveau, et `node docs/demo/shots.mjs en`.
3. Pour n'en refaire que certaines : `node docs/demo/shots.mjs fr 'combat|sky'`.

`docs/demo/shot-list.mjs` décrit chaque capture. Les cartes et les portraits de l'exemple viennent d'artistes, à créditer : voir les [crédits](/fr/play/credits). `docs/demo/make-art.mjs` les prépare. N'y mettez jamais d'image générée par une IA.

## Publier une version

Les numéros suivent [SemVer](https://semver.org/lang/fr/). Une fois les tests passés :

```bash
git tag -a v0.2.0 -m "Ce qui change"
git push origin v0.2.0
scripts/docker-publish.sh 0.2.0
```

Le script construit les images `noctaris-api` et `noctaris-web` pour amd64 et arm64, puis les envoie sur `ghcr.io`. Connectez-vous d'abord avec `docker login ghcr.io`. Pour un fork : `PREFIX=ghcr.io/votre-compte`.

Un numéro publié ne change plus de contenu : un oubli se corrige avec le numéro suivant.
