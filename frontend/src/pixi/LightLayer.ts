import { Container, type RenderTexture, Sprite, type Application, type Ticker } from 'pixi.js';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import type { LightSourceDto } from 'src/interfaces/api/map/lightSourceDto';
import type { WallDto } from 'src/interfaces/api/map/wallDto';
import { computeVisionPolygon, wallIntersectsCircle } from 'src/pixi/visionRaycasting';
import { GRADIENT_RT_SCALE, makeGradientRT, renderGradientToRT } from 'src/pixi/shaders/radialGradient';

const PPM = 50;

// Rounding step (px) for the nearby-walls cache during drags: the wall set
// only changes when crossing this step, so the filter+join is skipped per frame.
const WALLS_KEY_STEP = 32;

function nearbyWallsKey(cx: number, cy: number, range: number, walls: WallDto[]): string {
  return walls
    .filter(w => wallIntersectsCircle(cx, cy, range + WALLS_KEY_STEP, w))
    .map(w => `${w.x1.toFixed(0)},${w.y1.toFixed(0)},${w.x2.toFixed(0)},${w.y2.toFixed(0)},${w.type[0]},${w.isDoorOpen ? 1 : 0}`)
    .join('|');
}

interface LightEntry {
  wrapper: Container;
  sprite: Sprite;
  rt: RenderTexture;
  tickFn: (() => void) | null;
  phase: number;
  /** `${cx}|${cy}` — position in world space */
  posKey: string;
  /** Everything that affects RT content: range, colors, animation, nearby walls */
  shapeKey: string;
  range: number;
  animation: string;
}

/** Normalized light parameters shared by token lights and static sources. */
interface LightParams {
  id: string;
  cx: number;
  cy: number;
  range: number;
  alpha: number;
  brightPct: number;
  colorHex: string;
  animation: string;
}

interface WallsKeyCacheEntry {
  rx: number;
  ry: number;
  range: number;
  walls: WallDto[];
  key: string;
}

const TINT_COLORS: Record<string, [number, number, number, number]> = {
  darkvision: [60, 80, 140, 0.35],
  blindsight: [120, 50, 180, 0.3],
  truesight: [200, 170, 50, 0.25],
};

function hexToRgb(hex: string): [number, number, number] {
  const c = hex.replace('#', '');
  return [
    parseInt(c.substring(0, 2), 16) || 255,
    parseInt(c.substring(2, 4), 16) || 200,
    parseInt(c.substring(4, 6), 16) || 100,
  ];
}

// Per-animation tick factories — each returns the per-frame function.
const ANIMATIONS: Record<string, (entry: LightEntry, sprite: Sprite) => () => void> = {
  torch: (entry, sprite) => () => {
    entry.phase += 0.35;
    sprite.alpha = 0.92 + Math.sin(entry.phase) * 0.08;
    sprite.scale.set(0.995 + Math.sin(entry.phase * 0.87 + 1.3) * 0.015);
  },
  pulse: (entry, sprite) => () => {
    entry.phase += 0.052;
    const v = (Math.sin(entry.phase) + 1) / 2;
    sprite.alpha = 0.7 + v * 0.3;
    sprite.scale.set(1 + v * 0.15);
  },
  fire: (entry, sprite) => () => {
    entry.phase += 0.44;
    const s1 = Math.sin(entry.phase);
    const s2 = Math.sin(entry.phase * 2.17 + 0.9);
    const s3 = Math.sin(entry.phase * 0.43 + 2.3);
    sprite.alpha = 0.70 + s1 * 0.16 + s2 * 0.09 + s3 * 0.05;
    sprite.scale.x = 0.96 + s2 * 0.055 + s3 * 0.025;
    sprite.scale.y = 1.01 + s1 * 0.09 + s2 * 0.04;
    sprite.rotation = s3 * 0.045;
  },
  flicker: (entry, sprite) => {
    let smoothNoise = 0;
    return () => {
      entry.phase += 0.055;
      smoothNoise += ((Math.random() - 0.5) * 0.18 - smoothNoise) * 0.09;
      const s1 = Math.sin(entry.phase);
      const s2 = Math.sin(entry.phase * 0.61 + 1.7);
      const s3 = Math.sin(entry.phase * 1.33 + 0.5);
      sprite.alpha = 0.83 + s1 * 0.08 + s2 * 0.045 + s3 * 0.025 + smoothNoise;
      sprite.scale.set(0.978 + s3 * 0.022 + smoothNoise * 0.4);
    };
  },
  magic: (entry, sprite) => () => {
    entry.phase += 0.08;
    sprite.rotation += 0.003;
    sprite.alpha = 0.82 + Math.random() * 0.18;
    sprite.scale.set(0.97 + Math.sin(entry.phase) * 0.05);
  },
  breathe: (entry, sprite) => () => {
    entry.phase += 0.018;
    const v = (Math.sin(entry.phase) + 1) / 2;
    sprite.alpha = 0.35 + v * 0.50;
  },
  strobe: (_entry, sprite) => {
    let timer = 0;
    let nextFlash = 4 + Math.floor(Math.random() * 8);
    return () => {
      timer++;
      if (timer >= nextFlash) {
        sprite.visible = !sprite.visible;
        nextFlash = 3 + Math.floor(Math.random() * 10);
        timer = 0;
      }
    };
  },
  emergency: (entry, sprite) => () => {
    entry.phase += 0.09;
    sprite.alpha = Math.sin(entry.phase) > 0 ? 1.0 : 0.0;
  },
};

/** True for a lit token limited by its light visibility range that the viewer does not see. */
export function lightHiddenWithToken(t: TokenDto, visibleIds: Set<string>): boolean {
  return (t.character?.lightVisibilityRange ?? 0) > 0 && !visibleIds.has(t.id);
}

export class LightLayer {
  readonly lightContainer: Container;
  readonly visionContainer: Container;
  private lights = new Map<string, LightEntry>();
  private staticLights = new Map<string, LightEntry>();
  private visions = new Map<string, Sprite>();
  private wallsKeyCache = new Map<string, WallsKeyCacheEntry>();
  private ticker: Ticker;
  private app: Application;

  constructor(app: Application, parent: Container, ticker: Ticker) {
    this.app = app;
    this.ticker = ticker;
    this.lightContainer = new Container();
    this.visionContainer = new Container();
    parent.addChild(this.lightContainer);
    parent.addChild(this.visionContainer);
  }

  setLights(tokens: TokenDto[], visibleIds: Set<string>, gridSize: number, walls: WallDto[] = []): void {
    const half = gridSize / 2;
    const items: LightParams[] = [];
    for (const t of tokens) {
      if (!t.character?.lightEnabled) continue;
      // A light is seen from afar, except one limited by its visibility range: hidden with its token.
      if (lightHiddenWithToken(t, visibleIds)) continue;
      const range = (t.character.lightRangeMeters ?? 0) * PPM;
      if (range <= 0) continue;
      const intensity = t.character.lightIntensity ?? 1;
      items.push({
        id: t.id,
        cx: t.positionX + half,
        cy: t.positionY + half,
        range,
        alpha: Math.min(1, intensity * 0.55),
        brightPct: Math.max(0, (range - (t.character.lightAttenuationMeters ?? 0) * PPM) / range),
        colorHex: t.character.lightColorHex ?? '#ffc864',
        animation: t.character.lightAnimation ?? '',
      });
    }
    this._syncLights(this.lights, items, walls);
  }

  setStaticLights(sources: LightSourceDto[], walls: WallDto[] = []): void {
    const items: LightParams[] = [];
    for (const l of sources) {
      if (!l.isActive) continue;
      const range = l.rangeMeters * PPM;
      if (range <= 0) continue;
      const intensity = l.intensity ?? 1;
      items.push({
        id: l.id,
        cx: l.positionX,
        cy: l.positionY,
        range,
        alpha: Math.min(1, intensity * 0.55),
        brightPct: Math.max(0, (range - (l.attenuationMeters ?? 0) * PPM) / range),
        colorHex: l.colorHex ?? '#ffc864',
        animation: l.animation ?? 'none',
      });
    }
    this._syncLights(this.staticLights, items, walls);
  }

  // No-op: shapeKey hashes nearby walls directly, so no explicit invalidation needed.
  invalidateLightPolygons(): void {}

  private _cachedWallsKey(id: string, cx: number, cy: number, range: number, walls: WallDto[]): string {
    const rx = Math.round(cx / WALLS_KEY_STEP);
    const ry = Math.round(cy / WALLS_KEY_STEP);
    const cached = this.wallsKeyCache.get(id);
    if (cached && cached.rx === rx && cached.ry === ry && cached.range === range && cached.walls === walls) {
      return cached.key;
    }
    const key = nearbyWallsKey(rx * WALLS_KEY_STEP, ry * WALLS_KEY_STEP, range, walls);
    this.wallsKeyCache.set(id, { rx, ry, range, walls, key });
    return key;
  }

  private _losPolygon(cx: number, cy: number, range: number, walls: WallDto[]): { x: number; y: number }[] | undefined {
    if (walls.length === 0) return undefined;
    const polygon = computeVisionPolygon(cx, cy, range, 0, Math.PI * 2, walls);
    return polygon.length >= 3 ? polygon : undefined;
  }

  private _syncLights(map: Map<string, LightEntry>, items: LightParams[], walls: WallDto[]): void {
    const seen = new Set<string>();

    for (const p of items) {
      seen.add(p.id);

      const posKey = `${p.cx.toFixed(1)}|${p.cy.toFixed(1)}`;
      const shapeKey = `${p.range}|${p.alpha.toFixed(3)}|${p.brightPct.toFixed(3)}|${p.colorHex}|${p.animation}|${this._cachedWallsKey(p.id, p.cx, p.cy, p.range, walls)}`;

      const existing = map.get(p.id);
      if (existing) {
        if (existing.posKey === posKey && existing.shapeKey === shapeKey) continue;

        if (existing.shapeKey === shapeKey) {
          existing.wrapper.position.set(p.cx, p.cy);
          existing.posKey = posKey;
          continue;
        }

        if (existing.range === p.range && existing.animation === p.animation) {
          // Shape changed (params or walls) — re-render in-place, no RT alloc
          const [r, g, b] = hexToRgb(p.colorHex);
          renderGradientToRT(this.app.renderer, existing.rt, p.range, r, g, b, p.alpha, p.brightPct,
            this._losPolygon(p.cx, p.cy, p.range, walls), p.cx, p.cy);
          existing.wrapper.position.set(p.cx, p.cy);
          existing.posKey = posKey;
          existing.shapeKey = shapeKey;
          continue;
        }

        this._destroyLightEntry(existing);
      }

      const [r, g, b] = hexToRgb(p.colorHex);
      const rt = makeGradientRT(this.app.renderer, p.range, r, g, b, p.alpha, p.brightPct,
        this._losPolygon(p.cx, p.cy, p.range, walls), p.cx, p.cy);

      const wrapper = new Container();
      wrapper.position.set(p.cx, p.cy);
      // RT is downscaled — wrapper compensates so animations can freely touch sprite.scale
      wrapper.scale.set(1 / GRADIENT_RT_SCALE);
      this.lightContainer.addChild(wrapper);
      const sprite = new Sprite(rt);
      sprite.blendMode = 'add';
      sprite.anchor.set(0.5);
      wrapper.addChild(sprite);

      const entry: LightEntry = {
        wrapper, sprite, rt,
        tickFn: null, phase: Math.random() * Math.PI * 2,
        posKey, shapeKey, range: p.range, animation: p.animation,
      };
      this._attachAnimation(p.animation, entry, sprite);
      map.set(p.id, entry);
    }

    for (const [id, entry] of map) {
      if (!seen.has(id)) {
        this._destroyLightEntry(entry);
        map.delete(id);
        this.wallsKeyCache.delete(id);
      }
    }
  }

  setVisionTints(viewerTokens: TokenDto[], gridSize: number, fogEnabled: boolean): void {
    const seen = new Set<string>();

    if (fogEnabled) {
      for (const t of viewerTokens) {
        if (!t.character?.visionEnabled) continue;
        const range = (t.character.visionRangeMeters ?? 0) * PPM;
        if (range <= 0) continue;
        const mode = t.character.visionMode ?? 'basic';
        if (mode === 'basic') continue;
        const tintColor = TINT_COLORS[mode];
        if (!tintColor) continue;

        seen.add(t.id);

        const half = gridSize / 2;
        const cx = t.positionX + half;
        const cy = t.positionY + half;

        const existing = this.visions.get(t.id);
        if (existing) {
          existing.position.set(cx, cy);
          continue;
        }

        const [r, g, b, a] = tintColor;
        const rt = makeGradientRT(this.app.renderer, range, r, g, b, a, 0.7);
        const sprite = new Sprite(rt);
        sprite.anchor.set(0.5);
        sprite.scale.set(1 / GRADIENT_RT_SCALE);
        sprite.position.set(cx, cy);
        this.visionContainer.addChild(sprite);
        this.visions.set(t.id, sprite);
      }
    }

    for (const [id, sprite] of this.visions) {
      if (!seen.has(id)) {
        sprite.removeFromParent();
        sprite.destroy({ texture: true });
        this.visions.delete(id);
      }
    }
  }

  private _attachAnimation(animation: string, entry: LightEntry, sprite: Sprite): void {
    const factory = ANIMATIONS[animation];
    if (!factory) return;
    entry.tickFn = factory(entry, sprite);
    this.ticker.add(entry.tickFn);
  }

  private _destroyLightEntry(entry: LightEntry): void {
    if (entry.tickFn) this.ticker.remove(entry.tickFn);
    entry.sprite.destroy({ texture: false });
    entry.rt.destroy(true);
    entry.wrapper.removeFromParent();
    entry.wrapper.destroy({ children: false });
  }

  destroy(): void {
    for (const [, entry] of this.lights) this._destroyLightEntry(entry);
    this.lights.clear();
    for (const [, entry] of this.staticLights) this._destroyLightEntry(entry);
    this.staticLights.clear();
    for (const [, sprite] of this.visions) sprite.destroy({ texture: true });
    this.visions.clear();
    this.wallsKeyCache.clear();
    this.lightContainer.destroy({ children: true });
    this.visionContainer.destroy({ children: true });
  }
}
