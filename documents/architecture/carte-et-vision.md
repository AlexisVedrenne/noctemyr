# Carte, vision et murs

> Couches Pixi, vision, brouillard, murs, collisions. Repris de l'ancien `CLAUDE.md` le 23 déc. 2026 ; si le code dit autre chose, le code a raison et ce fichier est à corriger.

## Vision et brouillard sont indépendants

Ces deux systèmes sont **indépendants** et doivent le rester dans le code :

- **Vision** : ce qu'un token peut voir (portée, angle, mode, ownership joueur/MJ). Système de permission/filtrage. Fonctionne **avec ou sans fog activé**.
- **Fog of War** : l'overlay noir Pixi.js qui cache les zones non-explorées. Consomme les données de vision pour savoir quoi effacer. Optionnel par scène (`fogEnabled`).
- **Lumières tokens** : halos Pixi.js (`LightLayer.ts` — blend mode `add`, gradient radial via RenderTexture, LOS-clippé). Indépendants du fog. Fonctionnent même si `fogEnabled = false`. `TokenLightLayer.vue` désactivé (remplacé Pixi Phase 4).
- **Cycle jour/nuit** : `DayNightLayer.ts` — RenderTexture blanche percée par gradient doux par source lumineuse (`blend:erase`), redessinée seulement quand lumières / murs / portes changent ; montrée par deux sprites : ombre `multiply` (`darkSprite`) + éclat `screen` (`glowSprite`), **l'heure ne change que leur teinte et opacité** (palette `SKY` / `skyAt` : nuit bleu lune lisible, aube violette puis rose, heure dorée 17 h 15, coucher 18 h 30, crépuscule violet 19 h 30). **Le temps défile** (`setTime`) : saut ≥ 0,5 h = 3 s par les heures intermédiaires (plus court chemin du cadran), petits pas = 0,35 s, niveau neuf / ouverture / animations réduites = immédiat ; `setEnabled` = fondu 1,5 s ; `onTime` donne l'heure affichée aux nuages. Doit être instancié **avant** `LightLayer` — les halos `add` doivent être au-dessus des ténèbres pour que le rendu soit intégré.

**Ordre z Viewport Pixi (critique) :** `BackgroundLayer → WallLayer → PixiTokenLayer → PinLayer → DayNightLayer → speakingRingsContainer → LightLayer → FogLayer`

Ne jamais coupler la logique de vision à `FogLayer.ts`. Si fog désactivé, la vision (POV joueur, restriction ownership) doit continuer à fonctionner.

Vision, lumière et brouillard sont trois systèmes séparés (décision de juin 2026).

## Contexte WebGL perdu

- **Contexte WebGL perdu** (22 déc. 2026, bug de la session 2 : « j'ai l'impression d'avoir la vue MJ ») : Pixi récupère le contexte et renvoie les images (carte, jetons) mais **pas les textures de rendu** (brouillard, vision, halos, nuit), revenues vides → carte entière visible pour un joueur. `PixiStage` émet `context-lost` (`webglcontextlost` du canvas) ; `GamePage` masque aussitôt la carte (`.pixi-stage--lost`) puis **reconstruit tout le `PixiStage`** (`:key="pixiGeneration"`), dès que l'onglet est visible. Au montage, `PixiStage` applique la vue de la page (`syncViewport`) ; au démontage, il enregistre l'exploration en attente. Ne jamais compter sur la restauration du contexte par Pixi pour ce qui est dessiné dans une `RenderTexture`.

## Ce que voit un joueur

**Jetons vus par un joueur (16 déc. 2026)** — `useVision.visibleTokenIds` : sans jeton sélectionné, le joueur voit avec **tous ses jetons réunis** (avant : tous les jetons de la carte). **Distance de visibilité par lumière** (`Character.LightVisibilityRange`, cases) = **limite** : lumière allumée et distance > 0, le jeton n'est vu des autres qu'à cette distance (+ une demi-case, murs compris), quelle que soit leur vision ; son halo et sa trouée dans la nuit sont cachés avec lui (`lightHiddenWithToken`, `LightLayer`). 0 = pas de limite. Les autres lumières restent visibles de loin.

- **Vision** : `isPointSeenBy(x, y, viewerTokens, walls, gridSize)` (`visionRaycasting.ts`) = règle unique pour les boutons de porte, le son des portes entendu par un joueur et le clic sur une épingle (pas de vision réglée = tout est vu). Mur invisible = bloque les jetons seulement.

## Jetons hors de vue : gardés par le serveur (29 déc. 2026)

Un joueur ne reçoit que les jetons qu'il voit. Le MJ reçoit tout. `backend/Noctaris/Services/Sight/` :

- `SightRules` : la règle, **la même que la page** (`frontend/src/pixi/tokenSight.ts`), à changer des deux côtés ; `tests/integration/sight.mjs` les compare sur des changements tirés au hasard. Deux écarts voulus : tous les jetons du joueur comptent (le serveur ne connaît pas le jeton sélectionné, la page affine), et **une case de marge** sur les portées, pour que le jeton soit déjà là quand le pas suivant le montre. Aucune marge à travers un mur ou une porte fermée.
- `StageScene` : le niveau vu par ce calcul (jetons, murs qui arrêtent la vue, grille, brouillard), **en mémoire** tant qu'un joueur le regarde, relu en base à l'arrivée du premier. La base reste la vérité. `StageSightState` suppose **un seul serveur** par instance.
- `StageSight` : garde ce que chaque joueur a déjà reçu et lui dit la différence. Un verrou par niveau : l'instantané et les événements arrivent dans l'ordre.

**Jeton caché par le pas du joueur : gardé 3 secondes** (`StageSight.KeptAfterOwnStep`, 0.5.1). L'écran du joueur a toujours quelques pas d'avance sur le serveur : retiré aussitôt, un jeton caché le temps d'un pilier clignotait (mesuré : absent la moitié du temps avec 120 ms de réseau). Il reste où le joueur l'a vu, et la page le cache d'elle-même. S'il bouge, change ou quitte le niveau, il part tout de suite et sa nouvelle place n'est jamais envoyée. Une porte fermée par quelqu'un d'autre, le brouillard ou une relecture du niveau ne gardent rien.

Joueur sans jeton sur le niveau : brouillard activé = seulement les jetons des joueurs ; désactivé = tous. Un jeton sans vision réglée voit tout.

Conséquences pour la page : un jeton peut manquer.

- `TokenDto.labelNumber` : le numéro (« Gobelin 2 »), que le joueur ne peut plus compter.
- Boss hors de vue : `useBossesInCombat` garde sa barre, depuis le combat (`CombatParticipantDto.hpPercent`).
- Cible hors de vue : `combatTarget` et `readPublicSheet` lisent le personnage.
- Un pas du joueur est enregistré **tout de suite** (`useTokenInteraction.handleMove`) ; sur une connexion lente, les pas faits entre-temps partent en un seul envoi (`token.updateTokenNow`).

Mesuré : 104 jetons, 500 murs, 4 joueurs = 32 ms entre le pas et l'arrivée des jetons. Touche maintenue : le jeton arrive avant d'être visible, même avec 100 ms de réseau (`tests/e2e/sight.spec.ts`).

Restent envoyés à tous : murs, lumières posées, portails (la page en a besoin).

## Règles des murs

**Règles vision murs (déc. 2026) :** solid + door-fermée → bloquent la vision, le brouillard et la lumière. door-ouverte, window (toujours) et invisible (toujours) → laissent passer. Un mur invisible n'arrête que les jetons.
**Règles collision murs :** solid + invisible + door-fermée + window-fermée → bloquent. door-ouverte + window-ouverte → laissent passer. Une porte ou une fenêtre verrouillée par le MJ (clic droit) ne s'ouvre pas pour un joueur (refus serveur 403).
**Marge de collision (déc. 2026, choix de l'utilisateur)** — pour les **déplacements seulement**, le jeton est un carré réduit de `COLLISION_INSET_RATIO` (**0,45** = 45 % de son petit côté, de chaque côté ; `wallCollision.ts`, `collisionBox`) : presque seul le centre collisionne (proche de Foundry), collé à un mur il le recouvre de près d'une demi-case, les bouts de murs qui dépassent, les coins et les tracés imparfaits ne l'accrochent plus ; son centre ne traverse jamais. Vision, lumière, brouillard : jeton entier, inchangés. Historique : 0,15 laissait encore des jetons coincés ; 0,25 essayé ; 0,45 retenu par l'utilisateur après essai sur son instance (`bdad1b7`). 0,5 = centre seul. Distance « s'enfoncer » mesurée au **segment** du mur (pas à sa droite prolongée : un mur qui finit près du jeton ne l'empêchait plus de partir), tolérance max(1,5 px, 5 % du pas).
**Mur déjà à travers un jeton (déc. 2026)** — porte refermée sur lui, mur hors grille sous un jeton aimanté, mur tracé par-dessus : `wallThroughToken` (plus de 1,5 px dans la boîte). Pour ces murs, seul `movesDeeperIntoWall` compte : refus si le centre se rapproche de la ligne du mur ou passe de l'autre côté ; centre sur la ligne (≤ 1 px) = à cheval, sortie libre des deux côtés ; ils sont ensuite exclus des autres contrôles (rayons, pré-contrôle, « mur dans la case d'arrivée » via le paramètre `except` de `wallsInteriorIntersectAABB`). Clavier : tous les contrôles partent de la **vraie** position du jeton, jamais de sa case de grille (arrondie en haut à gauche, elle est de l'autre côté d'un mur contre lequel le jeton est collé par-dessous ou par la droite : chaque pas pour s'en éloigner « traversait » le mur — bug vu chez l'utilisateur, porte de taverne en biais, grille 256). Un coin qui croise un mur à moins de `TOUCH_PX` (1,5 px) de son départ ne fait que le toucher (porte en biais) ; un coin qui reste à moins de `TOUCH_PX` de la ligne du mur sur tout son trajet le frôle (`grazesWall` : longer un mur tracé à la main, jamais parfaitement droit) ; entrer dans le mur reste détecté par le trajet du centre. Glisser (joueur) : un axe bougé de moins d'une demi-case garde la coordonnée du jeton (l'aimant de grille viserait sinon l'autre côté du mur contre lequel il est collé). Avant : tout trajet qui faisait retraverser le bord dépassant était refusé → jeton coincé (glisse le long du mur, ne s'en éloigne plus). Vérif : `wallv.mjs` (scratchpad).
**Unités des portées** (23 déc. 2026, `pixi/lightUnits.ts`) : vision, lumière portée et atténuation d'un personnage sont **en cases** (`cellsToPx(cases, gridSize)`), malgré leur nom `...Meters`. Avant : 50 px par case quelle que soit la grille. Les lumières **posées** sur un niveau restent en unités de 50 px (`PLACED_LIGHT_UNIT_PX`), converties en cases par `LightSourceDialog`.

**Fichier clé vision :** `src/pixi/visionRaycasting.ts` — `blocksVision()`, `computeVisionPolygon()`, `isVisionOccluded()`, `wallIntersectsCircle()`
**Fichier clé collision :** `src/pixi/wallCollision.ts` — `tokenMovementBlocked()` (clavier), `clampMovementToWall()` (drag), `collisionBox()` (marge `COLLISION_INSET_RATIO`), `movesDeeperIntoAnyWall()`, `wallsInsideAABB()`. Le MJ qui glisse un jeton n'est jamais arrêté par les murs (clavier : si).
**Fichier clé wall editor :** `src/composables/map/useWallEditor.ts` — `wallSnapEnabled`, `snapTargetPos`, `snapPoint()`, `toggleWallSnap()`
**Piège earcut PixiJS 8 :** earcut échoue silencieusement au-delà de ~196 vertices → polygone invisible. Fix actuel : filtrage spatial (murs hors portée exclus) + STEP dynamique → total garanti < 140 vertices.

## Murs : état et histoire

**Système de murs — état actuel (juin 2026) :**
- ✅ Pose/édition : solid, invisible, door, window — CRUD complet + SignalR realtime
- ✅ Sélection/déplacement : mode select, drag corps ou endpoint, Delete key
- ✅ Collision tokens : les murs solid/invisible/door-fermée bloquent le déplacement
- ✅ **Vision bloquée par murs** : raycasting complet — `visionRaycasting.ts` calcule un polygone de visibilité depuis chaque token contre tous les murs bloquants. `FogLayer.ts` dessine ce polygone au lieu du cercle. `visibleTokenIds` vérifie l'occlusion murale.
- ✅ **Forme de vision polygone** : STEP dynamique (`max(36, 140 - nearby×6)`) + filtrage spatial `wallIntersectsCircle` — garantit < 140 vertices quel que soit le nombre de murs.
- ✅ **Exploration fog clippée par murs** : `_updateExplorationMask` appelle `computeVisionPolygon` per cercle d'exploration. Quand les murs changent, `invalidateExplorationMask()` force un re-bake complet. Les cercles chargés depuis DB sont aussi re-clippés contre les murs actuels.
- ✅ **Collision sub-grid** : `clampMovementToWall` (drag) glisse le token flush contre le mur — pas de gap d'une case. Keyboard garde `tokenMovementBlocked` (grid-snapped).
- ✅ **Snap murs sur la grille** : toggle "Snap à la grille" dans le sous-menu Murs (icône magnet, violet). Quand activé, endpoints snappent sur intersections grille (`Math.round(x/g)*g`). Corps déplacé sans snap. Fonctionne en pose ET en drag endpoint.
- ✅ **Magnet murs** : toujours actif, seuil `min(gridSize×0.4, 28px)`. Snape sur le point le plus proche sur tout segment (endpoint ET corps) via projection `t = clamp(dot/lenSq, 0,1)`. Priorité sur grid snap. Indicateur violet dans WallLayer. Anchor exclu pour éviter auto-snap sur départ segment.
- ✅ **Ergonomie tracé** : click-drag pose anchor au mousedown + crée le mur au mouseup (seuil 10px). Indicateur anchor blanc visible. Clic droit avec anchor actif = annule segment (sans supprimer de mur).
- ✅ **Bug mini-walls magnet corrigé (juin 2026)** : `setSuppressNextClick(true)` toujours mis au mousedown en mode wall draw (plus seulement si drag ≥ 10px). Sans ça : mousedown crée le mur + déplace anchor vers P2 → événement `click` réappelle `onWallClick` → magnet exclut P2 (anti-self-snap) → snap retourne coords brutes du curseur → mini-wall parasite. Fix dans `GamePage.vue` `onPointerDownWrapped`.
- ✅ **Collision flush murs (juin 2026)** : marge 1px supprimée dans `clampMovementToWall` — token flush contre mur au drag.
- ✅ **Vision porte temps réel (juin 2026)** : `PixiStage.vue` walls watcher appelle `updateCurrentVision` → fog recalculé immédiatement à l'ouverture/fermeture porte.

- **Bugs murs ✅ CORRIGÉS (juin 2026)** — vision polygone + collision sub-grid (voir section murs ci-dessous).
- **Collision murs flush ✅ (juin 2026)** — `clampMovementToWall` : marge 1px supprimée. Token s'arrête bord visuel flush contre le mur (`minT` direct, plus de `safeT`). Pour murs sur ligne de grille, token atterrit sur position grille correcte.
- **Vision porte temps réel ✅ (juin 2026)** — Ouverture/fermeture porte déclenche maintenant `updateCurrentVision` immédiatement. Fix : le watcher `walls` dans `composables/map/stage/useStageWalls.ts` appelle `fogLayer.updateCurrentVision(visionShapes, lightShapes)` après `buildBaseFog`. Le `computed` `visionShapes` dépend de `walls` → recalcul polygones automatique.

## Performance du brouillard

- **Fix fog ✅** — reconstruction exploration depuis mémoire à la sélection d'un token.
- **Perf brouillard d'exploration (16 déc. 2026, gels du MJ en session)** — `FogLayer` : polygone de chaque cercle en cache (`polygonCache`, vidé par `invalidateExplorationMask`), calculé en tâche de fond après chargement (`warmPolygons`) ; `buildBaseFog` ne recuit rien quand le brouillard est caché (MJ sans sélection) et recuit tout quand la liste affichée change (identité du tableau). `useFogExploration` : listes non réactives, doublons par clé, un cercle tous les quarts de rayon, autosauvegarde des seuls personnages modifiés. **Ne jamais raycaster toute l'exploration dans un geste** ; mesurer avec `pw/freezeprobe.mjs` (export de la carte de session de l'utilisateur, `documents/maps-export-2026-12-16.zip`, non versionné).
- **Perf Pixi ✅** — réduction VRAM/draw calls/redraws ; hash murs par lumière (fix freeze après toggle porte).

## Lumières sur la carte graphique

- **Refactoring GPU lumières ✅ (juin 2026)** — `LightLayer` + `DayNightLayer` : canvas 2D long-lived remplacés par `RenderTexture` (pattern hybride canvas temp → RT → `canvas.width=0`). Helper `renderGradientToRT`/`makeGradientRT`/`renderEraserToRT`/`makeEraserRT` dans `src/pixi/shaders/radialGradient.ts`. Élimine double stockage VRAM (~8MB→4MB/lumière) et `CanvasSource` long-lived. Contexte WebGL stable — plus de `CONTEXT_LOST_WEBGL`.

## Jetons : déplacement et caméra

- **Drag joueur amélioré ✅ (juin 2026)** — remplace tick-based (150ms/case) par drag instantané avec collision mur. Ghost pendant le drag (token ne bouge qu'au mouseup, identique au MJ). Clamp depuis `originX/Y` (position de départ) à chaque frame — empêche le contournement des murs en plusieurs frames. `useTokenInteraction.ts` branche joueur réécrite.
- **Camera follow joueur ✅ (juin 2026)** — caméra suit le token du joueur après chaque déplacement (drag souris + clavier + slide mur). `usePanZoom.ts` : `smoothCenterOn` (tween ease-in-out quad 300ms via RAF), `centerOn` inchangé pour `fitView`. Callback `onPlayerDropped?(x, y, wCells, hCells)` dans `useTokenInteraction` — déclenché pour les joueurs uniquement, absent pour le MJ.

**Animation glissement tokens (mai 2026) :**
- `TokenSprite.ts` — `animateTo(x, y)` : tween 220ms ease-out via Ticker Pixi sur chaque sprite
- Premier positionnement : instantané. Moves suivants (local drop + SignalR `TokenUpdated`) : animés.
- `stepTween()` tick séparé du tick animation conditions (deux `tickFn` indépendants)

**Cross-fade skin garde-robe (juin 2026) :**
- `TokenSprite.ts` — `loadImage()` : si sprite existant → nouveau sprite fade-in 0→opacité + ancien fade-out opacité→0 en parallèle, 280ms ease-in-out quad via `stepFade()`. Premier chargement : fade-in simple. Fade interrompu : sprites orphelins nettoyés. Tick séparé `fadeTickFn`.

## Niveau d'un joueur à l'ouverture

- **Niveau d'un joueur à l'ouverture ✅ (règle revue le 16 déc. 2026, bug de la première session)** — `GET /api/token/campaign/{id}/my-stage` (`TokenRepository.FindPlayerTokenStageAsync`) : le niveau des joueurs s'il y a un jeton du joueur, sinon le niveau de son jeton le plus récemment modifié **seulement s'il a bougé après le dernier changement de niveau du MJ** (`Campaign.ActiveStageChangedAt` : portail, jeton posé par le MJ), sinon le niveau des joueurs. Avant : premier jeton venu → un jeton oublié sur une vieille carte y renvoyait le joueur. Front : `fetchPlayerStageId` dans `GamePage`, utilisé à l'ouverture (`restorePlayerStage`) et après une coupure (`game.resync(..., preferStageId)` → `map.fetchAll({ preferStageId })`, un seul changement de vue) ; ne change que la vue, jamais `activatedStageId` (le niveau des joueurs). Fallback localStorage si le backend échoue. MJ non affecté. Watch `currentStage.id` enregistré après restore (pas au setup) pour éviter d'écraser la valeur sauvée.

## Portails

- **Bug portails ✅ (juin 2026)** — spawn point dynamique au traverse : `ReturnPortalId` stocké sur `StagePortal`, destination calculée live (retour → spawnPoint stage → TargetX/Y fallback). Migration `AddPortalReturnPortalId`. Clic droit → dialog édition (PUT si edit, POST si create).

- **Bug portail returnPortalId ✅ (juin 2026)** — `usePortalManagement.ts` : `sanitizePortalPayload()` convertit `returnPortalId: ''` → `null` avant tout appel PUT/POST. Évitait 400 "JSON value could not be converted to Guid?" quand aucun portal retour sélectionné.

## Niveau sans image

- Un niveau peut n'avoir **aucune image** : la taille des couches (murs, nuit, nuages, brouillard) suit `mapWidth` / `mapHeight`, pas le chargement de l'image (`useStageBackground`). Les couches naissent souvent avant que le niveau soit connu, donc à la taille 0. Test : `images.spec.ts`, qui lit la couleur des pixels.

## Grille

- **Toggle grille ✅ (juin 2026)** — `Map.ShowGrid: bool` (défaut `true`), migration `AddShowGrid`. Toggle dans `MapConfigDialog.vue` onglet Général. Grille rendue via overlay CSS (`linear-gradient`) dans `PixiStage.vue` — z-index 20, clippée aux dimensions carte, réactive pan/zoom via `computed`. Plus aucun rendu de grille côté Pixi (stub `drawGrid` supprimé nov. 2026). `GameWeatherPanel.vue` → `PUT map/stage/save/config` (broadcast `StageUpdated`) au lieu de l'endpoint custom `/weather` (broadcast `WeatherChanged` sans handler). `WeatherWindAngle` ajouté dans `SaveMapStageConfig`.
