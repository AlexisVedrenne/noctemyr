import { Container, Graphics, RenderTexture, Sprite, type Application } from 'pixi.js';
import type { BLEND_MODES } from 'pixi.js';
import type { LightSourceDto } from 'src/interfaces/api/map/lightSourceDto';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import type { WallDto } from 'src/interfaces/api/map/wallDto';
import { computeVisionPolygon, wallIntersectsCircle } from 'src/pixi/visionRaycasting';
import { GRADIENT_RT_SCALE, makeEraserRT, renderEraserToRT } from 'src/pixi/shaders/radialGradient';

const PPM = 50;

// Full-map RenderTextures rendered at quarter linear resolution — darkness and
// light erasers are soft gradients, so scaling the display sprite ×4 is
// visually identical while dividing VRAM and fill rate by 16.
const RT_SCALE = 0.25;

function nearbyWallsHash(cx: number, cy: number, range: number, walls: WallDto[]): string {
  return walls
    .filter(w => wallIntersectsCircle(cx, cy, range, w))
    .map(w => `${w.x1.toFixed(0)},${w.y1.toFixed(0)},${w.x2.toFixed(0)},${w.y2.toFixed(0)},${w.isDoorOpen ? 1 : 0}`)
    .join('|');
}

interface Keyframe {
  hour: number;
  r: number;
  g: number;
  b: number;
  opacity: number;
}

const KEYFRAMES: Keyframe[] = [
  { hour:  0, r: 10,  g: 15,  b: 45,  opacity: 0.88 },
  { hour:  5, r: 10,  g: 15,  b: 45,  opacity: 0.88 },
  { hour:  6, r: 220, g: 100, b: 40,  opacity: 0.45 },
  { hour:  8, r: 255, g: 255, b: 255, opacity: 0.00 },
  { hour: 17, r: 255, g: 255, b: 255, opacity: 0.00 },
  { hour: 18, r: 180, g: 70,  b: 30,  opacity: 0.35 },
  { hour: 20, r: 10,  g: 15,  b: 45,  opacity: 0.80 },
  { hour: 24, r: 10,  g: 15,  b: 45,  opacity: 0.88 },
];

function interpolate(timeOfDay: number): { r: number; g: number; b: number; opacity: number } {
  const t = ((timeOfDay % 24) + 24) % 24;
  let lo = KEYFRAMES[KEYFRAMES.length - 1]!;
  let hi = KEYFRAMES[0]!;
  for (let i = 0; i < KEYFRAMES.length - 1; i++) {
    if (t >= KEYFRAMES[i]!.hour && t < KEYFRAMES[i + 1]!.hour) {
      lo = KEYFRAMES[i]!;
      hi = KEYFRAMES[i + 1]!;
      break;
    }
  }
  const range = hi.hour - lo.hour;
  const f = range > 0 ? (t - lo.hour) / range : 0;
  return {
    r: Math.round(lo.r + (hi.r - lo.r) * f),
    g: Math.round(lo.g + (hi.g - lo.g) * f),
    b: Math.round(lo.b + (hi.b - lo.b) * f),
    opacity: lo.opacity + (hi.opacity - lo.opacity) * f,
  };
}

/** Normalized light shape shared by token lights and static sources. */
interface EraserParams {
  id: string;
  cx: number;
  cy: number;
  range: number;
  brightPct: number;
}

interface LightPolygonCacheEntry {
  polygon: { x: number; y: number }[];
  key: string;
}

interface EraserCacheEntry {
  rt: RenderTexture;
  range: number;
  key: string;
}

export class DayNightLayer {
  private app: Application;
  private mapWidth: number;
  private mapHeight: number;

  private renderTexture: RenderTexture | null = null;
  private eraserRT: RenderTexture | null = null;
  readonly darkSprite: Sprite;

  private polygonCache = new Map<string, LightPolygonCacheEntry>();
  private eraserCache = new Map<string, EraserCacheEntry>();

  private lastParamsKey = '';

  constructor(app: Application, viewport: Container, mapWidth: number, mapHeight: number) {
    this.app = app;
    this.mapWidth = mapWidth;
    this.mapHeight = mapHeight;

    this.darkSprite = new Sprite();
    this.darkSprite.blendMode = 'multiply';
    this.darkSprite.visible = false;
    this.darkSprite.scale.set(1 / RT_SCALE);
    viewport.addChild(this.darkSprite);

    if (mapWidth > 0 && mapHeight > 0) {
      this._createTexture(mapWidth, mapHeight);
    }
  }

  private _createTexture(w: number, h: number): void {
    this.renderTexture?.destroy(true);
    this.eraserRT?.destroy(true);
    for (const [, entry] of this.eraserCache) {
      entry.rt.destroy(true);
    }
    this.eraserCache.clear();

    const rw = Math.max(1, Math.ceil(w * RT_SCALE));
    const rh = Math.max(1, Math.ceil(h * RT_SCALE));
    this.renderTexture = RenderTexture.create({ width: rw, height: rh });
    this.eraserRT = RenderTexture.create({ width: rw, height: rh });
    this.darkSprite.texture = this.renderTexture;
  }

  setSize(width: number, height: number): void {
    if (width === this.mapWidth && height === this.mapHeight) return;
    this.mapWidth = width;
    this.mapHeight = height;
    this.lastParamsKey = '';
    if (width > 0 && height > 0) {
      this._createTexture(width, height);
    }
  }

  // No-op: cache keys embed per-light nearby-wall hashes (same approach as LightLayer),
  // so invalidation is automatic when wall state changes.
  invalidateLightPolygons(): void {}

  update(
    timeOfDay: number,
    tokenLights: TokenDto[],
    staticLights: LightSourceDto[],
    walls: WallDto[],
    gridSize: number,
  ): void {
    if (!this.renderTexture || this.mapWidth <= 0 || this.mapHeight <= 0) return;

    const { r, g, b, opacity } = interpolate(timeOfDay);

    const doorStateKey = walls
      .filter(w => w.type === 'door' || w.type === 'window')
      .map(w => `${w.id[0]}:${w.isDoorOpen ? 1 : 0}`)
      .join(',');
    const lightKey = [
      ...tokenLights.map((t) => `t:${t.id}:${t.positionX}:${t.positionY}:${t.character?.lightRangeMeters ?? 0}:${t.character?.lightAttenuationMeters ?? 0}`),
      ...staticLights.map((l) => `s:${l.id}:${l.positionX}:${l.positionY}:${l.rangeMeters}:${l.attenuationMeters ?? 0}:${l.isActive}`),
    ].join('|');
    const paramsKey = `${timeOfDay.toFixed(2)}|${doorStateKey}|${lightKey}`;

    if (paramsKey === this.lastParamsKey) return;
    this.lastParamsKey = paramsKey;

    if (opacity < 0.01) {
      this.darkSprite.visible = false;
      return;
    }

    this.darkSprite.visible = true;
    this._render(r, g, b, opacity, tokenLights, staticLights, walls, gridSize);
  }

  private _getPolygon(
    id: string,
    posX: number, posY: number,
    rangePixels: number,
    walls: WallDto[],
  ): { x: number; y: number }[] {
    const wallHash = nearbyWallsHash(posX, posY, rangePixels, walls);
    const key = `${posX.toFixed(1)}:${posY.toFixed(1)}:${rangePixels.toFixed(1)}:${wallHash}`;
    const cached = this.polygonCache.get(id);
    if (cached && cached.key === key) return cached.polygon;

    const polygon = walls.length > 0
      ? computeVisionPolygon(posX, posY, rangePixels, 0, Math.PI * 2, walls)
      : [];

    this.polygonCache.set(id, { polygon, key });
    return polygon;
  }

  /**
   * Returns a cached RenderTexture for the given light eraser.
   * Re-renders in-place (same RT) when range is unchanged — no alloc/dealloc.
   * Recreates only when range changes (different texture size required).
   */
  private _getEraserTexture(p: EraserParams, walls: WallDto[]): RenderTexture {
    const wallHash = nearbyWallsHash(p.cx, p.cy, p.range, walls);
    const pKey = `${p.cx.toFixed(1)}:${p.cy.toFixed(1)}:${p.range.toFixed(1)}:${p.brightPct.toFixed(4)}:${wallHash}`;
    const cached = this.eraserCache.get(p.id);
    if (cached && cached.key === pKey) return cached.rt;

    if (cached) {
      if (cached.range === p.range) {
        // Same RT size — re-render in-place, no GPU alloc/dealloc
        const polygon = this._getPolygon(p.id, p.cx, p.cy, p.range, walls);
        renderEraserToRT(this.app.renderer, cached.rt, p.range, p.brightPct,
          polygon.length >= 3 ? polygon : undefined, p.cx, p.cy);
        cached.key = pKey;
        return cached.rt;
      }
      // Range changed — different size, must recreate
      cached.rt.destroy(true);
    }

    const polygon = this._getPolygon(p.id, p.cx, p.cy, p.range, walls);
    const rt = makeEraserRT(this.app.renderer, p.range, p.brightPct,
      polygon.length >= 3 ? polygon : undefined, p.cx, p.cy);
    this.eraserCache.set(p.id, { rt, range: p.range, key: pKey });
    return rt;
  }

  private _normalizeLights(
    tokenLights: TokenDto[],
    staticLights: LightSourceDto[],
    gridSize: number,
  ): EraserParams[] {
    const half = gridSize / 2;
    const items: EraserParams[] = [];
    for (const t of tokenLights) {
      if (!t.character?.lightEnabled) continue;
      const range = (t.character.lightRangeMeters ?? 0) * PPM;
      if (range <= 0) continue;
      const attenuation = (t.character.lightAttenuationMeters ?? 0) * PPM;
      items.push({
        id: `t_${t.id}`,
        cx: t.positionX + half,
        cy: t.positionY + half,
        range,
        brightPct: Math.max(0, (range - attenuation) / range),
      });
    }
    for (const l of staticLights) {
      if (!l.isActive) continue;
      const range = l.rangeMeters * PPM;
      if (range <= 0) continue;
      const attPPM = (l.attenuationMeters ?? 0) * PPM;
      items.push({
        id: `s_${l.id}`,
        cx: l.positionX,
        cy: l.positionY,
        range,
        brightPct: Math.max(0, (range - attPPM) / range),
      });
    }
    return items;
  }

  private _render(
    r: number, g: number, b: number, opacity: number,
    tokenLights: TokenDto[],
    staticLights: LightSourceDto[],
    walls: WallDto[],
    gridSize: number,
  ): void {
    if (!this.eraserRT) return;

    const w = this.mapWidth;
    const h = this.mapHeight;

    // Scenes are drawn in map coordinates, scaled down into the quarter-res RTs.
    const eraserScene = new Container();
    eraserScene.scale.set(RT_SCALE);

    const ambient = new Graphics();
    ambient.rect(0, 0, w, h);
    ambient.fill({ color: 0xffffff, alpha: opacity * 0.15 });
    eraserScene.addChild(ambient);

    const seenIds = new Set<string>();

    for (const p of this._normalizeLights(tokenLights, staticLights, gridSize)) {
      seenIds.add(p.id);
      const rt = this._getEraserTexture(p, walls);
      const eraser = new Sprite(rt);
      eraser.blendMode = 'screen' as BLEND_MODES;
      // Eraser RTs are downscaled too — compensate to cover range*2 in map coords
      eraser.scale.set(1 / GRADIENT_RT_SCALE);
      eraser.position.set(p.cx - p.range, p.cy - p.range);
      eraserScene.addChild(eraser);
    }

    // Remove stale eraser cache entries
    for (const [id, entry] of this.eraserCache) {
      if (!seenIds.has(id)) {
        entry.rt.destroy(true);
        this.eraserCache.delete(id);
        this.polygonCache.delete(id);
      }
    }

    this.app.renderer.render({ container: eraserScene, target: this.eraserRT, clear: true });
    // Destroy scene + sprites only (NOT their textures — those live in eraserCache)
    eraserScene.destroy({ children: true });

    const scene = new Container();
    scene.scale.set(RT_SCALE);
    const darkness = new Graphics();
    darkness.rect(0, 0, w, h);
    darkness.fill({ color: (r << 16) | (g << 8) | b, alpha: opacity });
    scene.addChild(darkness);

    const eraserSprite = new Sprite(this.eraserRT);
    eraserSprite.blendMode = 'erase' as BLEND_MODES;
    eraserSprite.scale.set(1 / RT_SCALE);
    scene.addChild(eraserSprite);

    this.app.renderer.render({ container: scene, target: this.renderTexture!, clear: true });
    scene.destroy({ children: true });
  }

  destroy(): void {
    this.darkSprite.destroy();
    this.renderTexture?.destroy(true);
    this.eraserRT?.destroy(true);
    for (const [, entry] of this.eraserCache) {
      entry.rt.destroy(true);
    }
    this.eraserCache.clear();
    this.polygonCache.clear();
  }
}
