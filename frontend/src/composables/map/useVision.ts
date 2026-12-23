import { computed } from 'vue';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import type { WallDto } from 'src/interfaces/api/map/wallDto';
import { computeVisionPolygon, isVisionOccluded } from 'src/pixi/visionRaycasting';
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

  // Token IDs visible to the current viewer — used by TokenLayer to hide out-of-sight tokens
  const visibleTokenIds = computed((): Set<string> => {
    // MJ without selection sees all
    if (isMJ() && !selectedTokenId()) return new Set(tokens().map((t) => t.id));

    const half = gridSize() / 2;
    const visible = new Set<string>();

    // Viewer tokens always visible
    for (const v of viewerTokens.value) visible.add(v.id);

    // Owned tokens always visible to the player (they can always see + select their own tokens)
    for (const t of ownedTokens.value) visible.add(t.id);

    // A lit token with a light visibility range is seen only from that close (walls block),
    // whatever the viewers' vision: "visible at 1 cell" means hidden farther away.
    const allViewers = [...viewerTokens.value, ...ownedTokens.value];
    const lightCapPx = (t: TokenDto): number =>
      t.character?.lightEnabled ? (t.character.lightVisibilityRange ?? 0) * gridSize() : 0;
    // Half a cell of tolerance: "1 cell" includes the diagonal neighbours.
    const seenWithin = (tx: number, ty: number, rangePx: number, viewers: TokenDto[]) =>
      viewers.some((v) => {
        const vx = v.positionX + half;
        const vy = v.positionY + half;
        return Math.hypot(tx - vx, ty - vy) <= rangePx && !isVisionOccluded(vx, vy, tx, ty, walls());
      });

    const visionViewers = viewerTokens.value.filter(
      (t) => t.character?.visionEnabled && (t.character.visionRangeMeters ?? 0) > 0,
    );

    for (const target of tokens()) {
      if (visible.has(target.id)) continue;
      const tx = target.positionX + half;
      const ty = target.positionY + half;

      const cap = lightCapPx(target);
      if (cap > 0) {
        if (seenWithin(tx, ty, cap + half, allViewers)) visible.add(target.id);
        continue;
      }

      // No viewer with a vision set: everything is seen.
      if (visionViewers.length === 0) {
        visible.add(target.id);
        continue;
      }
      for (const viewer of visionViewers) {
        const range = cellsToPx(viewer.character?.visionRangeMeters, gridSize());
        if (seenWithin(tx, ty, range, [viewer])) {
          visible.add(target.id);
          break;
        }
      }
    }

    return visible;
  });

  // Light shapes filtered to only visible tokens — fog and CSS glow must not reveal hidden tokens
  const visibleLightShapes = computed((): LightShape[] => {
    const ids = visibleTokenIds.value;
    return lightShapes.value.filter((s) => ids.has(s.token.id));
  });

  return { visionShapes, lightShapes, visibleLightShapes, visibleTokenIds, viewerTokens };
}
