import { Container, Sprite, Texture, type Ticker } from 'pixi.js';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';

const PPM = 50;

interface LightEntry {
  sprite: Sprite;
  tickFn: (() => void) | null;
  phase: number;
  paramsKey: string;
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

function makeLightTexture(
  range: number,
  r: number,
  g: number,
  b: number,
  alpha: number,
  brightPct: number,
): Texture {
  const size = Math.max(4, Math.ceil(range * 2));
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(range, range, 0, range, range, range);
  grad.addColorStop(0, `rgba(${r},${g},${b},${alpha})`);
  if (brightPct > 0.01 && brightPct < 0.99) {
    grad.addColorStop(brightPct, `rgba(${r},${g},${b},${alpha})`);
  }
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return Texture.from(canvas);
}

function makeVisionTexture(
  range: number,
  r: number,
  g: number,
  b: number,
  a: number,
): Texture {
  const size = Math.max(4, Math.ceil(range * 2));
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
  private visions = new Map<string, Sprite>();
  private ticker: Ticker;

  constructor(parent: Container, ticker: Ticker) {
    this.ticker = ticker;
    this.lightContainer = new Container();
    this.visionContainer = new Container();
    parent.addChild(this.lightContainer);
    parent.addChild(this.visionContainer);
  }

  setLights(tokens: TokenDto[], visibleIds: Set<string>, gridSize: number): void {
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
      const paramsKey = `${range}|${alpha.toFixed(3)}|${brightPct.toFixed(3)}|${colorHex}|${animation}`;

      const existing = this.lights.get(t.id);

      if (existing && existing.paramsKey === paramsKey) {
        existing.sprite.position.set(cx, cy);
        continue;
      }

      if (existing) this._destroyLightEntry(existing);

      const [r, g, b] = hexToRgb(colorHex);
      const texture = makeLightTexture(range, r, g, b, alpha, brightPct);
      const sprite = new Sprite(texture);
      sprite.blendMode = 'add';
      sprite.anchor.set(0.5);
      sprite.position.set(cx, cy);
      this.lightContainer.addChild(sprite);

      const entry: LightEntry = {
        sprite,
        tickFn: null,
        phase: Math.random() * Math.PI * 2,
        paramsKey,
      };

      // torch: ~18 frames/cycle at 60fps, two overlapping frequencies for organic feel
      if (animation === 'torch') {
        const fn = () => {
          entry.phase += 0.35;
          sprite.alpha = 0.92 + Math.sin(entry.phase) * 0.08;
          sprite.scale.set(0.995 + Math.sin(entry.phase * 0.87 + 1.3) * 0.015);
        };
        entry.tickFn = fn;
        this.ticker.add(fn);
      // pulse: ~120 frames/cycle at 60fps (matches CSS 2s)
      } else if (animation === 'pulse') {
        const fn = () => {
          entry.phase += 0.052;
          const v = (Math.sin(entry.phase) + 1) / 2;
          sprite.alpha = 0.7 + v * 0.3;
          sprite.scale.set(1 + v * 0.15);
        };
        entry.tickFn = fn;
        this.ticker.add(fn);
      }

      this.lights.set(t.id, entry);
    }

    for (const [id, entry] of this.lights) {
      if (!seen.has(id)) {
        this._destroyLightEntry(entry);
        this.lights.delete(id);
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

  private _destroyLightEntry(entry: LightEntry): void {
    if (entry.tickFn) this.ticker.remove(entry.tickFn);
    entry.sprite.removeFromParent();
    entry.sprite.destroy({ texture: true });
  }

  destroy(): void {
    for (const [, entry] of this.lights) this._destroyLightEntry(entry);
    this.lights.clear();
    for (const [, sprite] of this.visions) sprite.destroy({ texture: true });
    this.visions.clear();
    this.lightContainer.destroy({ children: true });
    this.visionContainer.destroy({ children: true });
  }
}
