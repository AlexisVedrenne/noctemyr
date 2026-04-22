import { computed } from 'vue';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';

const PPM = 50;

export type VisionShape = {
  cx: number;
  cy: number;
  radius: number;
  startRad: number;
  endRad: number;
  token: TokenDto;
};

export type LightShape = {
  cx: number;
  cy: number;
  radius: number;
  token: TokenDto;
};

export function useVision(
  tokens: () => TokenDto[],
  isMJ: () => boolean,
  currentUserId: () => string | null,
  selectedTokenId: () => string | null,
  gridSize: () => number,
) {
  // Tokens whose vision is active for the current POV
  const viewerTokens = computed(() => {
    const all = tokens();
    if (isMJ()) {
      const selId = selectedTokenId();
      if (selId) return all.filter((t) => t.id === selId);
      return all;
    }
    return all.filter((t) => t.character?.owner?.id === currentUserId());
  });

  // Vision shapes for Pixi fog clearing
  const visionShapes = computed((): VisionShape[] => {
    const shapes: VisionShape[] = [];
    const half = gridSize() / 2;
    // Minimum presence radius: 1 cell, so the player always sees where their token stands
    const presenceRadius = gridSize();

    for (const t of viewerTokens.value) {
      const cx = t.positionX + half;
      const cy = t.positionY + half;

      if (!t.character?.visionEnabled || (t.character.visionRangeMeters ?? 0) <= 0) {
        // No vision configured → still reveal presence radius around token
        shapes.push({ cx, cy, radius: presenceRadius, startRad: -Math.PI, endRad: Math.PI, token: t });
        continue;
      }

      const range = (t.character.visionRangeMeters ?? 0) * PPM;
      const mode = t.character.visionMode ?? 'basic';
      const forcedFull = mode === 'blindsight' || mode === 'truesight';
      const angleDeg = forcedFull ? 360 : (t.character.visionAngleDeg ?? 360);
      const angle = Math.max(0, Math.min(360, angleDeg));
      const halfRad = (angle * Math.PI) / 360;

      shapes.push({
        cx,
        cy,
        radius: Math.max(range, presenceRadius),
        startRad: angle < 360 ? -halfRad : -Math.PI,
        endRad: angle < 360 ? halfRad : Math.PI,
        token: t,
      });
    }
    return shapes;
  });

  // Light shapes for Pixi fog clearing — all tokens, viewer-independent
  const lightShapes = computed((): LightShape[] => {
    const shapes: LightShape[] = [];
    const half = gridSize() / 2;

    for (const t of tokens()) {
      if (!t.character?.lightEnabled) continue;
      const range = (t.character.lightRangeMeters ?? 0) * PPM;
      if (range <= 0) continue;

      shapes.push({
        cx: t.positionX + half,
        cy: t.positionY + half,
        radius: range,
        token: t,
      });
    }
    return shapes;
  });

  // Token IDs visible to the current viewer — used by TokenLayer to hide out-of-sight tokens
  const visibleTokenIds = computed((): Set<string> => {
    // MJ without selection sees all
    if (isMJ() && !selectedTokenId()) return new Set(tokens().map((t) => t.id));

    const half = gridSize() / 2;
    const visible = new Set<string>();

    // Own tokens always visible
    for (const v of viewerTokens.value) visible.add(v.id);

    const visionViewers = viewerTokens.value.filter(
      (t) => t.character?.visionEnabled && (t.character.visionRangeMeters ?? 0) > 0,
    );

    if (visionViewers.length === 0) {
      // No vision configured → show all tokens
      for (const t of tokens()) visible.add(t.id);
      return visible;
    }

    for (const target of tokens()) {
      if (visible.has(target.id)) continue;
      const tx = target.positionX + half;
      const ty = target.positionY + half;

      for (const viewer of visionViewers) {
        const vx = viewer.positionX + half;
        const vy = viewer.positionY + half;
        const range = (viewer.character?.visionRangeMeters ?? 0) * PPM;
        const dist = Math.sqrt((tx - vx) ** 2 + (ty - vy) ** 2);
        if (dist <= range) {
          visible.add(target.id);
          break;
        }
      }
    }

    return visible;
  });

  return { visionShapes, lightShapes, visibleTokenIds, viewerTokens };
}
