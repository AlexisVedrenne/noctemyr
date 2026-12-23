# Drawing the map

The map is drawn by **Pixi.js 8** in a single canvas. `PixiStage.vue` creates the layers; `composables/map/stage/` keeps them up to date.

## The layers, from bottom to top

1. Background image
2. Walls (seen by the GM)
3. Tokens
4. Pins
5. Day and night
6. Lights
7. Clouds
8. Fog

The order matters: the night darkens, lights are added on top, the fog hides everything. The weather falls in front, and stops at the roofs.

## Vision, light and fog are independent

- **Vision** is a rule: what a player is allowed to see. It applies even without fog.
- **Fog** is a drawing, which reads the vision to know what to uncover.
- **Lights** are halos.

Mixing them has caused bugs before: keep them apart.

## Computing vision

`visionRaycasting.ts` casts rays from the token to the walls and makes a polygon out of them.

- There are fewer rays when there are many walls. The polygon stays under 140 points: beyond about 196, triangulation fails without a word.
- `isPointSeenBy` answers "is this point seen?". Doors, sounds and pins all use it.

| | Stops sight | Stops the token |
|---|---|---|
| Solid wall, closed door | yes | yes |
| Closed window, invisible wall | no | yes |
| Open door, open window | no | no |

For moves, the token is reduced to its centre (`COLLISION_INSET_RATIO`): it goes round corners without catching.

## Known traps

- **Lost WebGL context**: Pixi loads the images again, but not the textures it drew itself (fog, lights). A player would see the whole map. `GamePage` hides it at once and rebuilds the scene.
- **Never recompute the whole exploration during a gesture.** The polygons are cached.
- **Animate in seconds**, not in frames: otherwise everything runs twice as fast on a 144 Hz screen.
- **Release** temporary textures.

## A new light animation

Add it in `pixi/lightAnimations.ts`, the only source for the map and the preview, then in the zod schemas and in `LightService.KnownAnimations` on the server.
