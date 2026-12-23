# Le front

`frontend/src/` : Vue 3 en Composition API, TypeScript, Quasar 2, Pinia.

| Dossier | Contenu |
|---|---|
| `pages/` | Une page par route |
| `components/` | Par domaine. `game/` : l'écran de jeu, un dossier par panneau |
| `composables/` | La logique, par domaine : `map/`, `realtime/`, `audio/`, `game/`, `ui/` |
| `stores/` | Un store Pinia par domaine |
| `pixi/` | Les couches de la carte |
| `realtime/` | Le client SignalR |
| `game-systems/` | Un dossier par système |
| `i18n/` | Les textes, en français et en anglais |
| `interfaces/` | Les types des DTO |

## L'écran de jeu

`pages/campaign/GamePage.vue` assemble trois sections de `components/game/page/` : la carte, ce qui l'entoure, et les fenêtres. Son état vient de `useGamePage()`, que les sections lisent avec `injectGamePage()`.

::: warning L'ordre des appels compte
Dans `useGamePage` et `PixiStage.vue`, chaque composable enregistre des *watchers* à son appel. Changer l'ordre change leur ordre d'exécution.
:::

Un panneau est un composant `Game…Panel.vue`, avec ses lignes et sa logique dans le même dossier. Il sert aussi au téléphone : vérifiez-le en étroit.

## Les fenêtres

Partez de la classe `.seuil-dialog` et de `SeuilDialogHead`. Une question oui / non : `useSeuilConfirm()`. Une suppression : `ConfirmDeleteDialog`. L'erreur s'affiche **dans** la fenêtre, et la saisie est gardée.

## La direction visuelle

« Le Seuil » : une nuit bleue, un seul or, New Rocker pour les titres et jamais pour le corps du texte. Les variables sont dans `css/seuil.css`, la partie dans `css/seuil-game.css`.

## Compiler

```bash
npx quasar build            # appli classique
npx quasar build -m pwa     # appli installable, comme dans l'image Docker
```
