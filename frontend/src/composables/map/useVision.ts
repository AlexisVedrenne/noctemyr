import { computed } from 'vue';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import type { WallDto } from 'src/interfaces/api/map/wallDto';
import { computeVisionPolygon } from 'src/pixi/visionRaycasting';
import { tokensInSight } from 'src/pixi/tokenSight';
import { cellsToPx } from 'src/pixi/lightUnits';

export type VisionShape = {
  cx: number;
  cy: number;
  radius: number;
  startRad: number;
  endRad: number;
  token: TokenDto;
  polygon?: { x: number; y: number }[];
};

export type LightShape = {
  cx: number;
  cy: number;
  radius: number;
  token: TokenDto;
  polygon?: { x: number; y: number }[];
};

export function useVision(
  tokens: () => TokenDto[],
  isMJ: () => boolean,
  currentUserId: () => string | null,
  selectedTokenId: () => string | null,
  gridSize: () => number,
  walls: () => WallDto[],
) {
  // Tokens with full vision active (selected token for player/MJ, or all for MJ without selection)
  const viewerTokens = computed(() => {
    const all = tokens();
    if (isMJ()) {
      const selId = selectedTokenId();
      if (selId) return all.filter((t) => t.id === selId);
      return all;
    }
    // Player: the selected owned token sees; without one, all their tokens see together
    // (otherwise every token on the map would be visible to a player who selected nothing).
    const selId = selectedTokenId();
    const userId = currentUserId();
    if (selId) {
      const sel = all.find((t) => t.id === selId && t.character?.owner?.id === userId);
      if (sel) return [sel];
    }
    return all.filter((t) => t.character?.owner?.id === userId);
  });

  // All tokens owned by the current player (used for presence radius)
  const ownedTokens = computed(() =>
    isMJ()
      ? []
      : tokens().filter((t) => t.character?.owner?.id === currentUserId()),
  );

  const visionShapes = computed((): VisionShape[] => {
    const shapes: VisionShape[] = [];
    const half = gridSize() / 2;
    const presenceRadius = gridSize();

    const withPolygon = (
      cx: number, cy: number, radius: number, startRad: number, endRad: number,
    ) => {
      const poly = computeVisionPolygon(cx, cy, radius, startRad, endRad, walls());
      return poly.length >= 3 ? poly : undefined;
    };

    const pushShape = (
      cx: number, cy: number, radius: number,
      startRad: number, endRad: number, token: TokenDto,
    ) => {
      const shape: VisionShape = { cx, cy, radius, startRad, endRad, token };
      const poly = withPolygon(cx, cy, radius, startRad, endRad);
      if (poly) shape.polygon = poly;
      shapes.push(shape);
    };

    const addFullVision = (t: TokenDto) => {
      const cx = t.positionX + half;
      const cy = t.positionY + half;

      if (!t.character?.visionEnabled || (t.character.visionRangeMeters ?? 0) <= 0) {
        pushShape(cx, cy, presenceRadius, -Math.PI, Math.PI, t);
        return;
      }

      const range = cellsToPx(t.character.visionRangeMeters, gridSize());
      const mode = t.character.visionMode ?? 'basic';
      const forcedFull = mode === 'blindsight' || mode === 'truesight';
      const angleDeg = forcedFull ? 360 : (t.character.visionAngleDeg ?? 360);
      const angle = Math.max(0, Math.min(360, angleDeg));
      const halfRad = (angle * Math.PI) / 360;
      const startRad = angle < 360 ? -halfRad : -Math.PI;
      const endRad = angle < 360 ? halfRad : Math.PI;
      pushShape(cx, cy, Math.max(range, presenceRadius), startRad, endRad, t);
    };

    const addPresence = (t: TokenDto) => {
      pushShape(t.positionX + half, t.positionY + half, presenceRadius, -Math.PI, Math.PI, t);
    };

    // Full vision for viewer tokens
    const viewerIds = new Set(viewerTokens.value.map((t) => t.id));
    for (const t of viewerTokens.value) addFullVision(t);

    // Presence radius for all owned tokens not already in full vision
    for (const t of ownedTokens.value) {
      if (!viewerIds.has(t.id)) addPresence(t);
    }

    return shapes;
  });

  // Light shapes — all tokens, viewer-independent.
  // Polygon is wall-clipped so fog is only erased where light actually reaches.
  const lightShapes = computed((): LightShape[] => {
    const shapes: LightShape[] = [];
    const half = gridSize() / 2;
    const ws = walls();

    for (const t of tokens()) {
      if (!t.character?.lightEnabled) continue;
      const range = cellsToPx(t.character.lightRangeMeters, gridSize());
      if (range <= 0) continue;

      const cx = t.positionX + half;
      const cy = t.positionY + half;
      const poly = computeVisionPolygon(cx, cy, range, -Math.PI, Math.PI, ws);
      const shape: LightShape = { cx, cy, radius: range, token: t };
      if (poly.length >= 3) shape.polygon = poly;
      shapes.push(shape);
    }
    return shapes;
  });

  // Token IDs visible to the current viewer — used by TokenLayer to hide out-of-sight tokens. A player only
  // receives the tokens around their sight (one cell more than it): this hides the last ones.
  const visibleTokenIds = computed((): Set<string> => {
    // MJ without selection sees all
    if (isMJ() && !selectedTokenId()) return new Set(tokens().map((t) => t.id));

    return tokensInSight(tokens(), viewerTokens.value, ownedTokens.value, walls(), gridSize());
  });

  // Light shapes filtered to only visible tokens — fog and CSS glow must not reveal hidden tokens
  const visibleLightShapes = computed((): LightShape[] => {
    const ids = visibleTokenIds.value;
    return lightShapes.value.filter((s) => ids.has(s.token.id));
  });

  return { visionShapes, lightShapes, visibleLightShapes, visibleTokenIds, viewerTokens };
}
