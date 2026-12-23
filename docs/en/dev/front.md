# The front end

`frontend/src/`: Vue 3 with the Composition API, TypeScript, Quasar 2, Pinia.

| Folder | Content |
|---|---|
| `pages/` | One page per route |
| `components/` | By domain. `game/`: the game screen, one folder per panel |
| `composables/` | The logic, by domain: `map/`, `realtime/`, `audio/`, `game/`, `ui/` |
| `stores/` | One Pinia store per domain |
| `pixi/` | The layers of the map |
| `realtime/` | The SignalR client |
| `game-systems/` | One folder per system |
| `i18n/` | Texts, in French and in English |
| `interfaces/` | The types of the DTOs |

## The game screen

`pages/campaign/GamePage.vue` assembles three sections of `components/game/page/`: the map, what surrounds it, and the windows. Its state comes from `useGamePage()`, which the sections read with `injectGamePage()`.

::: warning The order of the calls matters
In `useGamePage` and `PixiStage.vue`, each composable registers watchers when it is called. Changing the order changes the order they run in.
:::

A panel is a `Game…Panel.vue` component, with its rows and its logic in the same folder. It is also used on phones: check it in a narrow width.

## Windows

Start from the `.seuil-dialog` class and `SeuilDialogHead`. A yes / no question: `useSeuilConfirm()`. A deletion: `ConfirmDeleteDialog`. The error shows **inside** the window, and what was typed is kept.

## The visual direction

"Le Seuil" (the threshold): a blue night, a single gold, New Rocker for titles and never for body text. The variables are in `css/seuil.css`, the game in `css/seuil-game.css`.

## Building

```bash
npx quasar build            # plain app
npx quasar build -m pwa     # installable app, as in the Docker image
```
