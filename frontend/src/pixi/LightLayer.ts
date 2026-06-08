import { Container, Sprite, Texture, type CanvasSource, type Ticker } from 'pixi.js';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import type { LightSourceDto } from 'src/interfaces/api/map/lightSourceDto';
import type { WallDto } from 'src/interfaces/api/map/wallDto';
import { computeVisionPolygon, wallIntersectsCircle } from 'src/pixi/visionRaycasting';

const PPM = 50;

function nearbyWallsKey(cx: number, cy: number, range: number, walls: WallDto[]): string {
  return walls
    .filter(w => wallIntersectsCircle(cx, cy, range, w))
    .map(w => `${w.x1.toFixed(0)},${w.y1.toFixed(0)},${w.x2.toFixed(0)},${w.y2.toFixed(0)},${w.type[0]},${w.isDoorOpen ? 1 : 0}`)
    .join('|');
}

interface LightEntry {
  wrapper: Container;
  sprite: Sprite;
  canvas: HTMLCanvasElement;
  tickFn: (() => void) | null;
  phase: number;
  /** `${cx}|${cy}` — position in world space */
  posKey: string;
  /** Everything that affects canvas content: range, colors, animation, nearby walls */
  shapeKey: string;
  range: number;
  animation: string;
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

/**
 * Draw (or redraw) a radial-gradient light onto an existing canvas.
 * Canvas must already be sized to `ceil(range * 2)`.
 * Clears before drawing so this is safe for in-place updates.
 */
function fillLightCanvas(
  canvas: HTMLCanvasElement,
  range: number,
  r: number, g: number, b: number,
  alpha: number,
  brightPct: number,
  polygon?: { x: number; y: number }[],
  cx?: number, cy?: number,
): void {
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const grad = ctx.createRadialGradient(range, range, 0, range, range, range);
  grad.addColorStop(0, `rgba(${r},${g},${b},${alpha})`);
  if (brightPct > 0.01 && brightPct < 0.99) {
    grad.addColorStop(brightPct, `rgba(${r},${g},${b},${alpha})`);
  }
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (polygon && polygon.length >= 3 && cx !== undefined && cy !== undefined) {
    const feather = Math.max(3, Math.min(12, range * 0.025));
    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = canvas.width;
    maskCanvas.height = canvas.height;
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
    maskCanvas.width = 0; // Free GPU-backed canvas surface immediately
  }
}

/** Allocate a new canvas and draw a light onto it. */
function makeLightCanvas(
  range: number,
  r: number, g: number, b: number,
  alpha: number,
  brightPct: number,
  polygon?: { x: number; y: number }[],
  cx?: number, cy?: number,
): HTMLCanvasElement {
  const size = Math.min(8192, Math.max(4, Math.ceil(range * 2)));
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  fillLightCanvas(canvas, range, r, g, b, alpha, brightPct, polygon, cx, cy);
  return canvas;
}

function makeVisionTexture(
  range: number,
  r: number, g: number, b: number, a: number,
): Texture {
  const size = Math.min(8192, Math.max(4, Math.ceil(range * 2)));
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(range, range, 0, range, range, range);
  grad.addColorStop(0, `rgba(${r},${g},${b},${a})`);
  grad.addColorStop(0.7, `rgba(${r},${g},${b},${a})`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return Texture.from(canvas);
}

export class LightLayer {
  readonly lightContainer: Container;
  readonly visionContainer: Container;
  private lights = new Map<string, LightEntry>();
  private staticLights = new Map<string, LightEntry>();
  private visions = new Map<string, Sprite>();
  private ticker: Ticker;

  constructor(parent: Container, ticker: Ticker) {
    this.ticker = ticker;
    this.lightContainer = new Container();
    this.visionContainer = new Container();
    parent.addChild(this.lightContainer);
    parent.addChild(this.visionContainer);
  }

  setLights(tokens: TokenDto[], visibleIds: Set<string>, gridSize: number, walls: WallDto[] = []): void {
    const seen = new Set<string>();

    for (const t of tokens) {
      if (!t.character?.lightEnabled || !visibleIds.has(t.id)) continue;
      const range = (t.character.lightRangeMeters ?? 0) * PPM;
      if (range <= 0) continue;

      seen.add(t.id);

      const half = gridSize / 2;
      const cx = t.positionX + half;
      const cy = t.positionY + half;
      const attenuation = t.character.lightAttenuationMeters ?? 0;
      const intensity = t.character.lightIntensity ?? 1;
      const colorHex = t.character.lightColorHex ?? '#ffc864';
      const alpha = Math.min(1, intensity * 0.55);
      const brightPct = Math.max(0, (range - attenuation * PPM) / range);
      const animation = t.character.lightAnimation ?? '';

      const posKey = `${cx.toFixed(1)}|${cy.toFixed(1)}`;
      const shapeKey = `${range}|${alpha.toFixed(3)}|${brightPct.toFixed(3)}|${colorHex}|${animation}|${nearbyWallsKey(cx, cy, range, walls)}`;

      const existing = this.lights.get(t.id);
      if (existing) {
        if (existing.posKey === posKey && existing.shapeKey === shapeKey) continue;

        if (existing.shapeKey === shapeKey) {
          // Only position changed — no texture ops needed, just move the wrapper
          existing.wrapper.position.set(cx, cy);
          existing.posKey = posKey;
          continue;
        }

        if (existing.range === range && existing.animation === animation) {
          // Shape changed (LOS or params), same canvas size and animation — update in-place
          const [r, g, b] = hexToRgb(colorHex);
          const polygon = walls.length > 0
            ? computeVisionPolygon(cx, cy, range, 0, Math.PI * 2, walls)
            : [];
          fillLightCanvas(existing.canvas, range, r, g, b, alpha, brightPct,
            polygon.length >= 3 ? polygon : undefined, cx, cy);
          (existing.sprite.texture.source as CanvasSource).update();
          existing.wrapper.position.set(cx, cy);
          existing.posKey = posKey;
          existing.shapeKey = shapeKey;
          continue;
        }

        this._destroyLightEntry(existing);
      }

      const [r, g, b] = hexToRgb(colorHex);
      const polygon = walls.length > 0
        ? computeVisionPolygon(cx, cy, range, 0, Math.PI * 2, walls)
        : [];
      const canvas = makeLightCanvas(range, r, g, b, alpha, brightPct,
        polygon.length >= 3 ? polygon : undefined, cx, cy);
      const texture = Texture.from(canvas);

      const wrapper = new Container();
      wrapper.position.set(cx, cy);
      this.lightContainer.addChild(wrapper);
      const sprite = new Sprite(texture);
      sprite.blendMode = 'add';
      sprite.anchor.set(0.5);
      wrapper.addChild(sprite);

      const entry: LightEntry = {
        wrapper, sprite, canvas,
        tickFn: null, phase: Math.random() * Math.PI * 2,
        posKey, shapeKey, range, animation,
      };
      this._attachAnimation(animation, entry, sprite);
      this.lights.set(t.id, entry);
    }

    for (const [id, entry] of this.lights) {
      if (!seen.has(id)) {
        this._destroyLightEntry(entry);
        this.lights.delete(id);
      }
    }
  }

  // No-op: paramsKey now hashes nearby walls directly, so no explicit invalidation needed.
  invalidateLightPolygons(): void {}

  setStaticLights(sources: LightSourceDto[], walls: WallDto[] = []): void {
    const seen = new Set<string>();

    for (const l of sources) {
      if (!l.isActive) continue;
      const range = l.rangeMeters * PPM;
      if (range <= 0) continue;

      seen.add(l.id);

      const cx = l.positionX;
      const cy = l.positionY;
      const intensity = l.intensity ?? 1;
      const colorHex = l.colorHex ?? '#ffc864';
      const alpha = Math.min(1, intensity * 0.55);
      const attPPM = (l.attenuationMeters ?? 0) * PPM;
      const brightPct = Math.max(0, (range - attPPM) / range);
      const animation = l.animation ?? 'none';

      const posKey = `${cx.toFixed(1)}|${cy.toFixed(1)}`;
      const shapeKey = `${range}|${alpha.toFixed(3)}|${brightPct.toFixed(3)}|${colorHex}|${animation}|${nearbyWallsKey(cx, cy, range, walls)}`;

      const existing = this.staticLights.get(l.id);
      if (existing) {
        if (existing.posKey === posKey && existing.shapeKey === shapeKey) continue;

        if (existing.shapeKey === shapeKey) {
          existing.wrapper.position.set(cx, cy);
          existing.posKey = posKey;
          continue;
        }

        if (existing.range === range && existing.animation === animation) {
          const [r, g, b] = hexToRgb(colorHex);
          const polygon = walls.length > 0
            ? computeVisionPolygon(cx, cy, range, 0, Math.PI * 2, walls)
            : [];
          fillLightCanvas(existing.canvas, range, r, g, b, alpha, brightPct,
            polygon.length >= 3 ? polygon : undefined, cx, cy);
          (existing.sprite.texture.source as CanvasSource).update();
          existing.wrapper.position.set(cx, cy);
          existing.posKey = posKey;
          existing.shapeKey = shapeKey;
          continue;
        }

        this._destroyLightEntry(existing);
      }

      const [r, g, b] = hexToRgb(colorHex);
      const polygon = walls.length > 0
        ? computeVisionPolygon(cx, cy, range, 0, Math.PI * 2, walls)
        : [];
      const canvas = makeLightCanvas(range, r, g, b, alpha, brightPct,
        polygon.length >= 3 ? polygon : undefined, cx, cy);
      const texture = Texture.from(canvas);

      const wrapper = new Container();
      wrapper.position.set(cx, cy);
      this.lightContainer.addChild(wrapper);
      const sprite = new Sprite(texture);
      sprite.blendMode = 'add';
      sprite.anchor.set(0.5);
      wrapper.addChild(sprite);

      const entry: LightEntry = {
        wrapper, sprite, canvas,
        tickFn: null, phase: Math.random() * Math.PI * 2,
        posKey, shapeKey, range, animation,
      };
      this._attachAnimation(animation, entry, sprite);
      this.staticLights.set(l.id, entry);
    }

    for (const [id, entry] of this.staticLights) {
      if (!seen.has(id)) {
        this._destroyLightEntry(entry);
        this.staticLights.delete(id);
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
        const texture = makeVisionTexture(range, r, g, b, a);
        const sprite = new Sprite(texture);
        sprite.anchor.set(0.5);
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
    if (animation === 'torch') {
      const fn = () => {
        entry.phase += 0.35;
        sprite.alpha = 0.92 + Math.sin(entry.phase) * 0.08;
        sprite.scale.set(0.995 + Math.sin(entry.phase * 0.87 + 1.3) * 0.015);
      };
      entry.tickFn = fn;
      this.ticker.add(fn);
    } else if (animation === 'pulse') {
      const fn = () => {
        entry.phase += 0.052;
        const v = (Math.sin(entry.phase) + 1) / 2;
        sprite.alpha = 0.7 + v * 0.3;
        sprite.scale.set(1 + v * 0.15);
      };
      entry.tickFn = fn;
      this.ticker.add(fn);
    } else if (animation === 'fire') {
      const fn = () => {
        entry.phase += 0.44;
        const s1 = Math.sin(entry.phase);
        const s2 = Math.sin(entry.phase * 2.17 + 0.9);
        const s3 = Math.sin(entry.phase * 0.43 + 2.3);
        sprite.alpha = 0.70 + s1 * 0.16 + s2 * 0.09 + s3 * 0.05;
        sprite.scale.x = 0.96 + s2 * 0.055 + s3 * 0.025;
        sprite.scale.y = 1.01 + s1 * 0.09 + s2 * 0.04;
        sprite.rotation = s3 * 0.045;
      };
      entry.tickFn = fn;
      this.ticker.add(fn);
    } else if (animation === 'flicker') {
      let smoothNoise = 0;
      const fn = () => {
        entry.phase += 0.055;
        smoothNoise += ((Math.random() - 0.5) * 0.18 - smoothNoise) * 0.09;
        const s1 = Math.sin(entry.phase);
        const s2 = Math.sin(entry.phase * 0.61 + 1.7);
        const s3 = Math.sin(entry.phase * 1.33 + 0.5);
        sprite.alpha = 0.83 + s1 * 0.08 + s2 * 0.045 + s3 * 0.025 + smoothNoise;
        sprite.scale.set(0.978 + s3 * 0.022 + smoothNoise * 0.4);
      };
      entry.tickFn = fn;
      this.ticker.add(fn);
    } else if (animation === 'magic') {
      const fn = () => {
        entry.phase += 0.08;
        sprite.rotation += 0.003;
        sprite.alpha = 0.82 + Math.random() * 0.18;
        sprite.scale.set(0.97 + Math.sin(entry.phase) * 0.05);
      };
      entry.tickFn = fn;
      this.ticker.add(fn);
    } else if (animation === 'breathe') {
      const fn = () => {
        entry.phase += 0.018;
        const v = (Math.sin(entry.phase) + 1) / 2;
        sprite.alpha = 0.35 + v * 0.50;
      };
      entry.tickFn = fn;
      this.ticker.add(fn);
    } else if (animation === 'strobe') {
      let timer = 0;
      let nextFlash = 4 + Math.floor(Math.random() * 8);
      const fn = () => {
        timer++;
        if (timer >= nextFlash) {
          sprite.visible = !sprite.visible;
          nextFlash = 3 + Math.floor(Math.random() * 10);
          timer = 0;
        }
      };
      entry.tickFn = fn;
      this.ticker.add(fn);
    } else if (animation === 'emergency') {
      const fn = () => {
        entry.phase += 0.09;
        sprite.alpha = Math.sin(entry.phase) > 0 ? 1.0 : 0.0;
      };
      entry.tickFn = fn;
      this.ticker.add(fn);
    }
  }

  private _destroyLightEntry(entry: LightEntry): void {
    if (entry.tickFn) this.ticker.remove(entry.tickFn);
    entry.sprite.destroy({ texture: true });
    entry.canvas.width = 0; // Free GPU-backed canvas surface immediately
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
    this.lightContainer.destroy({ children: true });
    this.visionContainer.destroy({ children: true });
  }
}
