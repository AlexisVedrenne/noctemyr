# Front Noctemyr

Détail : `documents/architecture/frontend.md`, `fenetres-et-design.md`. Design : `documents/design/direction-le-seuil.md`.

## Règles

- Composants Quasar d'abord. Tout texte passe par `t()` : `src/i18n/fr` est la source, `en` le miroir : un fichier par sujet, mêmes noms des deux côtés, la partie dans `game/`.
- Nom de l'appli : jamais écrit en dur. `@:{'app.name'}` dans un texte, `APP_NAME` (`config/appName.ts`) ailleurs, « l'appli » dans les `rules.*.md`. Il vient de `productName` (`package.json`) ; côté serveur, `Helpers/AppInfo.cs`.
- `frontend/.env` est à l'utilisateur : ne pas le modifier. Pour compiler vers une autre API : `.env.local.prod`, à supprimer ensuite.
- Pas de changement optimiste sans retour arrière : en cas d'échec, afficher `apiErrorMessage` et revenir à l'état du serveur.
- Fiche : lire et écrire par `game-systems/core/sheetAccess.ts`, jamais `token.character.sheetData`. Inventaire : `inventoryRef`.
- Requête sur un personnage en partie : ajouter `campaignParams(characterId)`.
- Télécharger une image dont on a l'adresse `mediaUrl()` : `fetchMedia(url)`, jamais `api.get(url)` (l'adresse de l'API serait mise deux fois en prod).
- Couleur : `components/form/ColorField.vue`. Documentation affichée : `components/docs/DocReader.vue`.
- Mouvement : lire `useReducedMotion()` ; animer `transform` et `opacity` seulement.
- Son : volumes de `useLocalAudioMix`. Pas de son au survol ni de bruit continu.

## Fenêtres

- Partir du socle `.seuil-dialog` + `SeuilDialogHead`. Oui / non : `useSeuilConfirm()`. Suppression : `ConfirmDeleteDialog`.
- **Dans un `.ts`, prendre `useQuasar().dialog` et `useQuasar().notify` pendant le setup**, jamais `Dialog` ou `Notify` importés de `quasar`.
- Fenêtre `persistent` : gérer Échap avec `useEscapeToCancel` ; si elle reste montée, passer la garde `() => !open.value`.
- Menu ou infobulle en partie : classe `sg-pop`. Bouton posé sur la carte : `.sg-mapbtn`.
- L'erreur s'affiche dans la fenêtre et la saisie est gardée.

## Styles

- Hors partie : sous `body.seuil`, posée par `useSeuilBody()`. En partie : `css/seuil-game.css`, `game.css`.
- Surfaces opaques sur la carte, jamais de `backdrop-filter`.
- Dans un style limité, pas de `:global(html.x) .y` : lier une classe au composant.
- Une fiche s'adapte à sa largeur par `@container sheet`, pas `@media`.

## Partie (`GamePage`)

- `GamePage.vue` = barre, dock et trois sections de `components/game/page/` : `GameMapLayers` (la carte), `GameHud` (autour), `GameWindows` (fenêtres). L'état vient de `useGamePage` ; une section le lit par `injectGamePage()`.
- **Dans `useGamePage`, l'ordre des appels compte** : ils enregistrent des watchers. Voir `documents/refactor-gamepage.md`.
- Une `:key` calculée à côté d'un `v-if` : une chaîne préfixée, jamais un nombre seul (Vue donne `0`, `1`… aux `v-if`).
- `realtime.setHandlers` ajoute des abonnés ; après un `await`, garder la fonction rendue et l'appeler au démontage.
- Fusion d'un événement : remettre à `null` les champs absents qui peuvent être vidés.
- Ne pas surveiller `map.currentStage` entier pour le son : surveiller l'id et les champs utiles.
- Un panneau = `Game…Panel.vue` (barre, liste, fenêtres) ; une ligne ou une carte de sa liste = un composant à côté, la logique = un composable du même dossier (`chat/`, `journal/`, `scenes/`, `pins/`). Style commun du dossier : `<style scoped src>`.
- Un panneau de la partie sert aussi au compagnon (`GameMobilePage`) : le vérifier en étroit.
- Hors partie, `characterStore.listByCampaign`, pas `fetchAllByCampaign`.
