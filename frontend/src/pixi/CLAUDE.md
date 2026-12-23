# Couches Pixi de la carte

Détail : `documents/architecture/carte-et-vision.md`, `meteo-et-lumieres.md`.

- **Ordre des couches** : Background → Wall → Token → Pin → DayNight → anneaux de parole → Light → Cloud → Fog. `DayNightLayer` est créée avant `LightLayer`.
- **`PixiStage.vue` crée les couches ; ce qui les met à jour est dans `composables/map/stage/`** : fond, jetons, brouillard, murs, ciel. L'ordre des appels dans `PixiStage.vue` compte (ordre des watchers).
- `weather/` : ce dont chaque météo est faite (`weatherRecipes.ts`), textures, éclairs, ronds de pluie. `token/` : image, états et anneaux de parole d'un jeton.
- **Vision et brouillard sont indépendants** : la vision marche brouillard coupé. Lumières et brouillard aussi.
- Vision (`visionRaycasting.ts`) : mur plein et porte fermée bloquent ; fenêtre, mur invisible et porte ouverte laissent passer.
- Collision (`wallCollision.ts`) : mur plein, mur invisible, porte et fenêtre fermées bloquent. Marge `COLLISION_INSET_RATIO` = 0,45, choisie par l'utilisateur.
- Portées d'un personnage en cases : `cellsToPx()` (`lightUnits.ts`) ; lumières posées : unités de 50 px.
- « Ce point est-il vu ? » : `isPointSeenBy`, règle unique.
- Polygone de vision sous 140 sommets : earcut échoue sans erreur vers 196.
- **Ne jamais recalculer toute l'exploration dans un geste** ; les polygones sont en cache dans `FogLayer`.
- Masque inversé : `setInverseMask()`. `setMask({ mask: null })` ne retire pas le masque. Un masque ne sert qu'une cible.
- Contexte WebGL perdu : Pixi ne restaure pas les `RenderTexture` ; `GamePage` reconstruit `PixiStage`.
- Animer en secondes (`deltaMS`), jamais par image. Animations réduites = immobile.
- Lumières animées : `lightAnimations.ts`, seule source. Une animation nouvelle s'ajoute aussi aux schémas zod et à `LightService.KnownAnimations`.
- Libérer textures et canvas temporaires. Mesurer sur la vraie carte graphique, pas en rendu logiciel.
