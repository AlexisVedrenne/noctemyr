import { Container, Graphics, RenderTexture, Sprite, Texture, type Application } from 'pixi.js';
import type { BLEND_MODES } from 'pixi.js';
import type { LightSourceDto } from 'src/interfaces/api/map/lightSourceDto';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import type { WallDto } from 'src/interfaces/api/map/wallDto';
import { computeVisionPolygon } from 'src/pixi/visionRaycasting';

const PPM = 50;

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

/**
 * Soft radial eraser canvas: white → transparent, feathered LOS mask.
 * Returns HTMLCanvasElement so callers can drawImage it with screen composite
 * without going through a PixiJS Texture (avoids WebGL premult-alpha quirks).
 */
function makeEraserCanvas(
  range: number,
  brightPct: number,
  polygon: { x: number; y: number }[] | undefined,
  cx: number,
  cy: number,
): HTMLCanvasElement {
  const size = Math.min(8192, Math.max(4, Math.ceil(range * 2)));
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(range, range, 0, range, range, range);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  if (brightPct > 0.01 && brightPct < 0.99) {
    grad.addColorStop(brightPct, 'rgba(255,255,255,1)');
  }
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  if (polygon && polygon.length >= 3) {
    // Feathered LOS mask instead of hard clip — removes seams where erasers meet.
    const feather = Math.max(3, Math.min(12, range * 0.025));
    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = size;
    maskCanvas.height = size;
    const maskCtx = maskCanvas.getContext('2d')!;
    maskCtx.filter = `blur(${feather}px)`;
    maskCtx.beginPath();
    maskCtx.moveTo(polygon[0]!.x - cx + range, polygon[0]!.y - cy + range);
    for (let i = 1; i < polygon.length; i++) {
      maskCtx.lineTo(polygon[i]!.x - cx + range, polygon[i]!.y - cy + range);
    }
    maskCtx.closePath();
    maskCtx.fillStyle = 'white';
    maskCtx.fill();
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(maskCanvas, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    maskCanvas.width = 0; // Free GPU-backed canvas surface immediately — don't wait for GC
  }

  return canvas;
}

interface LightPolygonCacheEntry {
  polygon: { x: number; y: number }[];
  key: string;
}

interface EraserCacheEntry {
  texture: Texture;
  key: string;
}

export class DayNightLayer {
  private app: Application;
  private mapWidth: number;
  private mapHeight: number;

  private renderTexture: RenderTexture | null = null;
  // Persistent intermediate RT for light contributions — reused across _render() calls.
  private eraserRT: RenderTexture | null = null;
  readonly darkSprite: Sprite;

  private polygonCache = new Map<string, LightPolygonCacheEntry>();
  // Per-light eraser texture cache keyed by light ID.
  // Rebuilt only when a light's position/params or the walls version changes.
  private eraserCache = new Map<string, EraserCacheEntry>();
  private wallsVersion = 0;

  // Last render params — skip re-render if nothing changed
  private lastParamsKey = '';

  constructor(app: Application, viewport: Container, mapWidth: number, mapHeight: number) {
    this.app = app;
    this.mapWidth = mapWidth;
    this.mapHeight = mapHeight;

    this.darkSprite = new Sprite();
    this.darkSprite.blendMode = 'multiply';
    this.darkSprite.visible = false;
    viewport.addChild(this.darkSprite);

    if (mapWidth > 0 && mapHeight > 0) {
      this._createTexture(mapWidth, mapHeight);
    }
  }

  private _createTexture(w: number, h: number): void {
    this.renderTexture?.destroy(true);
    this.eraserRT?.destroy(true);
    // Invalidate eraser cache on resize — textures are the wrong dimensions.
    for (const [, entry] of this.eraserCache) entry.texture.destroy(true);
    this.eraserCache.clear();

    this.renderTexture = RenderTexture.create({ width: w, height: h });
    this.eraserRT = RenderTexture.create({ width: w, height: h });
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

  invalidateLightPolygons(): void {
    this.wallsVersion++;
    this.polygonCache.clear();
    this.lastParamsKey = '';
    // eraserCache entries invalidated lazily: wallsVersion is part of each entry's key,
    // so cache misses trigger rebuild and old textures are destroyed+replaced in _render().
  }

  update(
    timeOfDay: number,
    tokenLights: TokenDto[],
    staticLights: LightSourceDto[],
    walls: WallDto[],
    gridSize: number,
  ): void {
    if (!this.renderTexture || this.mapWidth <= 0 || this.mapHeight <= 0) return;

    const { r, g, b, opacity } = interpolate(timeOfDay);

    // Build a cheap params key — skip render if nothing changed
    const lightKey = [
      ...tokenLights.map((t) => `t:${t.id}:${t.positionX}:${t.positionY}:${t.character?.lightRangeMeters ?? 0}:${t.character?.lightAttenuationMeters ?? 0}`),
      ...staticLights.map((l) => `s:${l.id}:${l.positionX}:${l.positionY}:${l.rangeMeters}:${l.attenuationMeters ?? 0}:${l.isActive}`),
    ].join('|');
    const paramsKey = `${timeOfDay.toFixed(2)}|${this.wallsVersion}|${lightKey}`;

    if (paramsKey === this.lastParamsKey) return;
    this.lastParamsKey = paramsKey;

    if (opacity < 0.01) {
      this.darkSprite.visible = false;
      return;
    }

    this.darkSprite.visible = true;
    this._render(r, g, b, opacity, timeOfDay, tokenLights, staticLights, walls, gridSize);
  }

  private _getPolygon(
    id: string,
    posX: number,
    posY: number,
    rangePixels: number,
    walls: WallDto[],
  ): { x: number; y: number }[] {
    const key = `${id}:${posX.toFixed(1)}:${posY.toFixed(1)}:${rangePixels.toFixed(1)}:${this.wallsVersion}`;
    const cached = this.polygonCache.get(id);
    if (cached && cached.key === key) return cached.polygon;

    const polygon = walls.length > 0
      ? computeVisionPolygon(posX, posY, rangePixels, 0, Math.PI * 2, walls)
      : [];

    this.polygonCache.set(id, { polygon, key });
    return polygon;
  }

  // Returns a cached Texture for the given light. Builds a new canvas+texture only
  // when the light's params or wallsVersion have changed since the last call.
  private _getEraserTexture(
    id: string,
    cx: number,
    cy: number,
    range: number,
    brightPct: number,
    walls: WallDto[],
  ): Texture {
    const pKey = `${cx.toFixed(1)}:${cy.toFixed(1)}:${range.toFixed(1)}:${brightPct.toFixed(4)}:${this.wallsVersion}`;
    const cached = this.eraserCache.get(id);
    if (cached && cached.key === pKey) return cached.texture;

    // Destroy stale texture before replacing.
    cached?.texture.destroy(true);

    const polygon = this._getPolygon(id, cx, cy, range, walls);
    const canvas = makeEraserCanvas(range, brightPct, polygon.length >= 3 ? polygon : undefined, cx, cy);
    const texture = Texture.from(canvas);
    this.eraserCache.set(id, { texture, key: pKey });
    return texture;
  }

  private _render(
    r: number, g: number, b: number, opacity: number,
    _timeOfDay: number,
    tokenLights: TokenDto[],
    staticLights: LightSourceDto[],
    walls: WallDto[],
    gridSize: number,
  ): void {
    if (!this.eraserRT) return;

    const w = this.mapWidth;
    const h = this.mapHeight;

    // Step 1: All light contributions → persistent eraserRT with 'screen' blend.
    // Screen: 1-(1-A)(1-B) — union of coverage, no double-erase at overlaps.
    const eraserScene = new Container();

    // Ambient floor: minimum brightness in shadow zones, proportional to scene darkness.
    const ambient = new Graphics();
    ambient.rect(0, 0, w, h);
    ambient.fill({ color: 0xffffff, alpha: opacity * 0.15 });
    eraserScene.addChild(ambient);

    const seenIds = new Set<string>();

    for (const t of tokenLights) {
      if (!t.character?.lightEnabled) continue;
      const range = (t.character.lightRangeMeters ?? 0) * PPM;
      if (range <= 0) continue;
      const half = gridSize / 2;
      const cx = t.positionX + half;
      const cy = t.positionY + half;
      const attenuation = (t.character.lightAttenuationMeters ?? 0) * PPM;
      const brightPct = Math.max(0, (range - attenuation) / range);

      const id = `t_${t.id}`;
      seenIds.add(id);

      const texture = this._getEraserTexture(id, cx, cy, range, brightPct, walls);
      const eraser = new Sprite(texture);
      eraser.blendMode = 'screen' as BLEND_MODES;
      eraser.position.set(cx - range, cy - range);
      eraserScene.addChild(eraser);
    }

    for (const l of staticLights) {
      if (!l.isActive) continue;
      const range = l.rangeMeters * PPM;
      if (range <= 0) continue;
      const cx = l.positionX;
      const cy = l.positionY;
      const attPPM = (l.attenuationMeters ?? 0) * PPM;
      const brightPct = Math.max(0, (range - attPPM) / range);

      const id = `s_${l.id}`;
      seenIds.add(id);

      const texture = this._getEraserTexture(id, cx, cy, range, brightPct, walls);
      const eraser = new Sprite(texture);
      eraser.blendMode = 'screen' as BLEND_MODES;
      eraser.position.set(cx - range, cy - range);
      eraserScene.addChild(eraser);
    }

    // Remove stale eraser cache entries (lights that no longer exist).
    for (const [id] of this.eraserCache) {
      if (!seenIds.has(id)) {
        this.eraserCache.get(id)!.texture.destroy(true);
        this.eraserCache.delete(id);
      }
    }

    // Render to persistent eraserRT — no allocation.
    this.app.renderer.render({ container: eraserScene, target: this.eraserRT, clear: true });
    // Destroy scene + sprites only (NOT their textures — those live in eraserCache).
    eraserScene.destroy({ children: true });

    // Step 2: Darkness + unified eraser → final RT
    const scene = new Container();
    const darkness = new Graphics();
    darkness.rect(0, 0, w, h);
    darkness.fill({ color: (r << 16) | (g << 8) | b, alpha: opacity });
    scene.addChild(darkness);

    const eraserSprite = new Sprite(this.eraserRT);
    eraserSprite.blendMode = 'erase' as BLEND_MODES;
    scene.addChild(eraserSprite);

    this.app.renderer.render({ container: scene, target: this.renderTexture!, clear: true });
    scene.destroy({ children: true });
  }

  destroy(): void {
    this.darkSprite.destroy();
    this.renderTexture?.destroy(true);
    this.eraserRT?.destroy(true);
    for (const [, entry] of this.eraserCache) entry.texture.destroy(true);
    this.eraserCache.clear();
    this.polygonCache.clear();
  }
}
