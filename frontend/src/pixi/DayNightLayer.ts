import { Container, Graphics, RenderTexture, Sprite, type Application, type Ticker } from 'pixi.js';
import type { BLEND_MODES } from 'pixi.js';
import type { LightSourceDto } from 'src/interfaces/api/map/lightSourceDto';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import type { WallDto } from 'src/interfaces/api/map/wallDto';
import { computeVisionPolygon, wallIntersectsCircle } from 'src/pixi/visionRaycasting';
import { GRADIENT_RT_SCALE, makeEraserRT, renderEraserToRT } from 'src/pixi/shaders/radialGradient';
import { PLACED_LIGHT_UNIT_PX, cellsToPx } from 'src/pixi/lightUnits';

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

/**
 * Sky palette by hour. Two passes over the map, both pierced by the lights:
 * - `mul` (multiply): the shade — 255 = untouched; at night a moonlit blue that keeps the map
 *   readable (red drops most, blue least: a cheap Purkinje-like shift) instead of black;
 * - `scr` (screen): a glow — the warm gold of late afternoon, the rose of dawn, a faint blue lift
 *   of the night blacks.
 * Values eased between keys (smoothstep), so dawn and dusk never pop.
 */
interface SkyKey {
  hour: number;
  mul: [number, number, number];
  mulA: number;
  scr: [number, number, number];
  scrA: number;
}

const NIGHT: Omit<SkyKey, 'hour'> = { mul: [58, 78, 138], mulA: 0.86, scr: [10, 18, 44], scrA: 0.4 };
const DAY: Omit<SkyKey, 'hour'> = { mul: [255, 255, 255], mulA: 0, scr: [0, 0, 0], scrA: 0 };

const SKY: SkyKey[] = [
  { hour: 0, ...NIGHT },
  { hour: 4.75, ...NIGHT },
  // Dawn: cold violet, then pale rose, then day.
  { hour: 5.75, mul: [118, 112, 172], mulA: 0.68, scr: [46, 34, 72], scrA: 0.22 },
  { hour: 6.75, mul: [255, 196, 200], mulA: 0.32, scr: [255, 176, 176], scrA: 0.1 },
  { hour: 8, ...DAY },
  { hour: 16, ...DAY },
  // Golden hour: warm, slightly brighter map.
  { hour: 17.25, mul: [255, 222, 168], mulA: 0.2, scr: [255, 164, 72], scrA: 0.15 },
  // Sunset: deep orange-rose, the light going.
  { hour: 18.5, mul: [232, 142, 118], mulA: 0.46, scr: [255, 112, 76], scrA: 0.11 },
  // Dusk: violet blue, then night.
  { hour: 19.5, mul: [120, 100, 170], mulA: 0.72, scr: [64, 42, 96], scrA: 0.16 },
  { hour: 20.5, ...NIGHT },
  { hour: 24, ...NIGHT },
];

export interface SkyState { mul: number; mulA: number; scr: number; scrA: number }

const lerp = (a: number, b: number, f: number) => a + (b - a) * f;
const rgb = (c: number[]) => (Math.round(c[0]!) << 16) | (Math.round(c[1]!) << 8) | Math.round(c[2]!);

export function skyAt(timeOfDay: number): SkyState {
  const t = ((timeOfDay % 24) + 24) % 24;
  let i = 0;
  while (i < SKY.length - 2 && t >= SKY[i + 1]!.hour) i++;
  const lo = SKY[i]!;
  const hi = SKY[i + 1]!;
  const span = hi.hour - lo.hour;
  const raw = span > 0 ? Math.min(1, Math.max(0, (t - lo.hour) / span)) : 0;
  const f = raw * raw * (3 - 2 * raw);
  return {
    mul: rgb(lo.mul.map((v, k) => lerp(v, hi.mul[k]!, f))),
    mulA: lerp(lo.mulA, hi.mulA, f),
    scr: rgb(lo.scr.map((v, k) => lerp(v, hi.scr[k]!, f))),
    scrA: lerp(lo.scrA, hi.scrA, f),
  };
}

/** Signed shortest way round the clock from `from` to `to` (hours, -12..12). */
function clockDelta(from: number, to: number): number {
  let d = (((to - from) % 24) + 24) % 24;
  if (d > 12) d -= 24;
  return d;
}

/** A jump longer than this plays as a time-lapse; shorter ones (dragging the clock) just follow. */
const LAPSE_MIN_H = 0.5;
const LAPSE_MS = 3000;
const FOLLOW_MS = 350;
const FADE_MS = 1500;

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
  /** The shade (multiply). Both sprites show the same texture: white, pierced by the lights. */
  readonly darkSprite: Sprite;
  /** The glow (screen): gold, rose, night lift. */
  private glowSprite: Sprite;
  /** Hour on screen, gliding towards `targetTime`. */
  private shownTime: number | null = null;
  private targetTime = 12;
  private lapseFrom = 12;
  private lapseDelta = 0;
  private lapseElapsed = 0;
  private lapseMs = 0;
  /** 0 = cycle off, 1 = on (fades when the GM turns it on / off). */
  private strength = 0;
  private strengthTarget = 0;
  private tickFn: (t: Ticker) => void;
  /** Hour on screen, every time it changes (cloud shadows follow it). */
  onTime: ((hour: number | null) => void) | null = null;
  /** Animations réduites: jumps are instant. */
  reducedMotion = false;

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
    this.glowSprite = new Sprite();
    this.glowSprite.blendMode = 'screen';
    this.glowSprite.visible = false;
    this.glowSprite.scale.set(1 / RT_SCALE);
    viewport.addChild(this.glowSprite);
    this.tickFn = (t) => this._tick(t.deltaMS);
    app.ticker.add(this.tickFn);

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
    this.glowSprite.texture = this.renderTexture;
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

  /**
   * Cycle on / off. Off fades the sky out (1.5 s); `instant` (new level, first load) skips fades.
   */
  setEnabled(enabled: boolean, instant = false): void {
    this.strengthTarget = enabled ? 1 : 0;
    if (instant || this.reducedMotion) this.strength = this.strengthTarget;
    if (!enabled && instant) this.shownTime = null;
    this._apply();
  }

  /**
   * The hour to show. A jump of half an hour or more plays as a time-lapse (3 s through the
   * hours in between, the short way round the clock); small steps (dragging the clock) follow
   * quickly. `instant`: new level, first load, reduced motion.
   */
  setTime(timeOfDay: number, instant = false): void {
    const t = ((timeOfDay % 24) + 24) % 24;
    this.targetTime = t;
    if (this.shownTime === null || instant || this.reducedMotion || this.strength === 0) {
      this.shownTime = t;
      this.lapseDelta = 0;
      this._apply();
      return;
    }
    const d = clockDelta(this.shownTime, t);
    if (Math.abs(d) < 0.001) return;
    this.lapseFrom = this.shownTime;
    this.lapseDelta = d;
    this.lapseElapsed = 0;
    this.lapseMs = Math.abs(d) >= LAPSE_MIN_H ? LAPSE_MS : FOLLOW_MS;
  }

  private _tick(deltaMS: number): void {
    const dt = Math.min(deltaMS, 100);
    let changed = false;
    if (this.strength !== this.strengthTarget) {
      const step = dt / FADE_MS;
      this.strength = this.strength < this.strengthTarget
        ? Math.min(this.strengthTarget, this.strength + step)
        : Math.max(this.strengthTarget, this.strength - step);
      changed = true;
    }
    if (this.lapseDelta !== 0 && this.shownTime !== null) {
      this.lapseElapsed += dt;
      const raw = Math.min(1, this.lapseElapsed / this.lapseMs);
      const e = raw < 0.5 ? 2 * raw * raw : 1 - Math.pow(-2 * raw + 2, 2) / 2;
      this.shownTime = (((this.lapseFrom + this.lapseDelta * e) % 24) + 24) % 24;
      if (raw >= 1) {
        this.shownTime = this.targetTime;
        this.lapseDelta = 0;
      }
      changed = true;
    }
    if (changed) this._apply();
  }

  /** Tint both passes for the hour on screen (no texture redraw: a time-lapse costs nothing). */
  private _apply(): void {
    const on = this.strength > 0.001 && this.shownTime !== null && !!this.renderTexture;
    const sky = skyAt(this.shownTime ?? 12);
    const mulA = sky.mulA * this.strength;
    const scrA = sky.scrA * this.strength;
    this.darkSprite.visible = on && mulA > 0.005;
    this.glowSprite.visible = on && scrA > 0.005;
    this.darkSprite.tint = sky.mul;
    this.darkSprite.alpha = mulA;
    this.glowSprite.tint = sky.scr;
    this.glowSprite.alpha = scrA;
    this.onTime?.(this.strengthTarget > 0 ? this.shownTime : null);
  }

  /** Redraws the light holes when the lights, their walls or the doors change. */
  update(
    tokenLights: TokenDto[],
    staticLights: LightSourceDto[],
    walls: WallDto[],
    gridSize: number,
  ): void {
    if (!this.renderTexture || this.mapWidth <= 0 || this.mapHeight <= 0) return;

    const doorStateKey = walls
      .filter(w => w.type === 'door' || w.type === 'window')
      .map(w => `${w.id[0]}:${w.isDoorOpen ? 1 : 0}`)
      .join(',');
    const lightKey = [
      ...tokenLights.map((t) => `t:${t.id}:${t.positionX}:${t.positionY}:${t.character?.lightRangeMeters ?? 0}:${t.character?.lightAttenuationMeters ?? 0}`),
      ...staticLights.map((l) => `s:${l.id}:${l.positionX}:${l.positionY}:${l.rangeMeters}:${l.attenuationMeters ?? 0}:${l.isActive}`),
    ].join('|');
    const paramsKey = `${gridSize}|${doorStateKey}|${lightKey}`;

    if (paramsKey === this.lastParamsKey) return;
    this.lastParamsKey = paramsKey;
    this._render(tokenLights, staticLights, walls, gridSize);
    this._apply();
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
      const range = cellsToPx(t.character.lightRangeMeters, gridSize);
      if (range <= 0) continue;
      const attenuation = cellsToPx(t.character.lightAttenuationMeters, gridSize);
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
      const range = l.rangeMeters * PLACED_LIGHT_UNIT_PX;
      if (range <= 0) continue;
      const attenuation = (l.attenuationMeters ?? 0) * PLACED_LIGHT_UNIT_PX;
      items.push({
        id: `s_${l.id}`,
        cx: l.positionX,
        cy: l.positionY,
        range,
        brightPct: Math.max(0, (range - attenuation) / range),
      });
    }
    return items;
  }

  private _render(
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
    // White = full sky effect; the lights erase it (the tint and strength live on the sprites).
    const sky = new Graphics();
    sky.rect(0, 0, w, h);
    sky.fill({ color: 0xffffff, alpha: 1 });
    scene.addChild(sky);

    const eraserSprite = new Sprite(this.eraserRT);
    eraserSprite.blendMode = 'erase' as BLEND_MODES;
    eraserSprite.scale.set(1 / RT_SCALE);
    scene.addChild(eraserSprite);

    this.app.renderer.render({ container: scene, target: this.renderTexture!, clear: true });
    scene.destroy({ children: true });
  }

  destroy(): void {
    this.app.ticker.remove(this.tickFn);
    this.onTime = null;
    this.darkSprite.destroy();
    this.glowSprite.destroy();
    this.renderTexture?.destroy(true);
    this.eraserRT?.destroy(true);
    for (const [, entry] of this.eraserCache) {
      entry.rt.destroy(true);
    }
    this.eraserCache.clear();
    this.polygonCache.clear();
  }
}
