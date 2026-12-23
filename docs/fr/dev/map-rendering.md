# Le rendu de la carte

La carte est dessinée par **Pixi.js 8** dans un seul canvas. `PixiStage.vue` crée les couches ; `composables/map/stage/` les tient à jour.

## Les couches, du fond vers le dessus

1. Image de fond
2. Murs (visibles du MJ)
3. Jetons
4. Épingles
5. Jour et nuit
6. Lumières
7. Nuages
8. Brouillard

L'ordre compte : la nuit assombrit, les lumières s'ajoutent par-dessus, le brouillard cache le tout. La météo tombe devant, et s'arrête aux toits.

## Vision, lumière et brouillard sont indépendants

- La **vision** est une règle : ce qu'un joueur a le droit de voir. Elle s'applique même sans brouillard.
- Le **brouillard** est un dessin, qui lit la vision pour savoir quoi découvrir.
- Les **lumières** sont des halos.

Les mélanger a déjà causé des bugs : gardez-les séparées.

## Le calcul de la vision

`visionRaycasting.ts` lance des rayons depuis le jeton jusqu'aux murs et en tire un polygone.

- Le nombre de rayons baisse quand il y a beaucoup de murs. Le polygone reste sous 140 sommets : au-delà d'environ 196, la triangulation échoue sans rien dire.
- `isPointSeenBy` répond à « ce point est-il vu ? ». Portes, sons et épingles l'utilisent tous.

| | Arrête la vue | Arrête le jeton |
|---|---|---|
| Mur plein, porte fermée | oui | oui |
| Fenêtre fermée, mur invisible | non | oui |
| Porte ouverte, fenêtre ouverte | non | non |

Pour les déplacements, le jeton est réduit à son centre (`COLLISION_INSET_RATIO`) : il passe les coins sans s'accrocher.

## Pièges connus

- **Contexte WebGL perdu** : Pixi recharge les images, mais pas les textures qu'il a dessinées lui-même (brouillard, lumières). Un joueur verrait toute la carte. `GamePage` la masque aussitôt et reconstruit la scène.
- **Ne recalculez jamais l'exploration entière pendant un geste.** Les polygones sont gardés en cache.
- **Animez en secondes**, pas en images : sinon tout va deux fois plus vite sur un écran à 144 Hz.
- **Libérez** les textures temporaires.

## Une nouvelle animation de lumière

Ajoutez-la dans `pixi/lightAnimations.ts`, seule source pour la carte et l'aperçu, puis dans les schémas zod et dans `LightService.KnownAnimations` côté serveur.
