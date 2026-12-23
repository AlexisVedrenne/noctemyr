import { Container, Graphics, type RenderTexture, Sprite, type Application, type Ticker } from 'pixi.js';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import type { LightSourceDto } from 'src/interfaces/api/map/lightSourceDto';
import type { WallDto } from 'src/interfaces/api/map/wallDto';
import { computeVisionPolygon, wallIntersectsCircle } from 'src/pixi/visionRaycasting';
import { GRADIENT_RT_SCALE, makeGradientRT, renderGradientToRT } from 'src/pixi/shaders/radialGradient';
import {
  WAVE_COUNT, animateLight, freshState, speedFactor, strengthFactor, type LightAnimState,
} from 'src/pixi/lightAnimations';
import { PLACED_LIGHT_UNIT_PX, cellsToPx } from 'src/pixi/lightUnits';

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
  /** Animation clock (seconds × speed) and per-light seed (two torches never flicker together). */
  time: number;
  seed: number;
  speed: number;
  strength: number;
  state: LightAnimState;
  /** `waves`: halo copies spreading out. `emergency`: the beam (halo copy + rotating wedge mask). */
  waveSprites: Sprite[];
  beamSprite: Sprite | null;
  beamMask: Graphics | null;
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
  /** 0..1, 0.5 = normal (see lightAnimations). */
  speed: number;
  strength: number;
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

  private tickFn: (t: Ticker) => void;
  /** Animations réduites: halos stay still. */
  private reducedMotion = false;

  constructor(app: Application, parent: Container, ticker: Ticker) {
    this.app = app;
    this.ticker = ticker;
    this.lightContainer = new Container();
    this.visionContainer = new Container();
    parent.addChild(this.lightContainer);
    parent.addChild(this.visionContainer);
    this.tickFn = (t) => this._tick(t.deltaMS);
    ticker.add(this.tickFn);
  }

  setReducedMotion(reduced: boolean): void {
    if (reduced === this.reducedMotion) return;
    this.reducedMotion = reduced;
    for (const map of [this.lights, this.staticLights]) {
      for (const e of map.values()) this._applyState(e, reduced ? null : e.state);
    }
  }

  /** One pass for every animated light (time based: same pace whatever the frame rate). */
  private _tick(deltaMS: number): void {
    if (this.reducedMotion) return;
    const dt = Math.min(deltaMS, 100) / 1000;
    for (const map of [this.lights, this.staticLights]) {
      for (const e of map.values()) {
        if (e.animation === 'none' || !e.animation) continue;
        e.time += dt * speedFactor(e.speed);
        if (animateLight(e.animation, e.time, e.seed, strengthFactor(e.strength), e.state)) this._applyState(e, e.state);
      }
    }
  }

  /** Applies an animation state to a halo (`null` = at rest). */
  private _applyState(e: LightEntry, st: LightAnimState | null): void {
    const s = st ?? freshState();
    const sp = e.sprite;
    sp.alpha = s.alpha;
    sp.scale.set(s.scaleX, s.scaleY);
    sp.rotation = s.rotation;
    sp.tint = s.tint;
    // Offsets are a share of the range, in the RT's own (downscaled) pixels.
    const r = e.range * GRADIENT_RT_SCALE;
    sp.position.set(s.offsetX * r, s.offsetY * r);
    for (let i = 0; i < e.waveSprites.length; i++) {
      const w = e.waveSprites[i]!;
      const p = s.waves?.[i];
      w.visible = p !== undefined;
      if (p === undefined) continue;
      w.scale.set(0.25 + p * 0.9);
      w.alpha = (1 - p) * (1 - p) * 0.9;
      w.tint = s.tint;
    }
    if (e.beamSprite && e.beamMask) {
      e.beamSprite.visible = s.beam !== null;
      e.beamMask.rotation = s.beam ?? 0;
    }
  }

  setLights(tokens: TokenDto[], visibleIds: Set<string>, gridSize: number, walls: WallDto[] = []): void {
    const half = gridSize / 2;
    const items: LightParams[] = [];
    for (const t of tokens) {
      if (!t.character?.lightEnabled) continue;
      // A light is seen from afar, except one limited by its visibility range: hidden with its token.
      if (lightHiddenWithToken(t, visibleIds)) continue;
      const range = cellsToPx(t.character.lightRangeMeters, gridSize);
      if (range <= 0) continue;
      const intensity = t.character.lightIntensity ?? 1;
      items.push({
        id: t.id,
        cx: t.positionX + half,
        cy: t.positionY + half,
        range,
        alpha: Math.min(1, intensity * 0.55),
        brightPct: Math.max(0, (range - cellsToPx(t.character.lightAttenuationMeters, gridSize)) / range),
        colorHex: t.character.lightColorHex ?? '#ffc864',
        animation: t.character.lightAnimation ?? '',
        speed: t.character.lightAnimationSpeed ?? 0.5,
        strength: t.character.lightAnimationIntensity ?? 0.5,
      });
    }
    this._syncLights(this.lights, items, walls);
  }

  setStaticLights(sources: LightSourceDto[], walls: WallDto[] = []): void {
    const items: LightParams[] = [];
    for (const l of sources) {
      if (!l.isActive) continue;
      const range = l.rangeMeters * PLACED_LIGHT_UNIT_PX;
      if (range <= 0) continue;
      const intensity = l.intensity ?? 1;
      items.push({
        id: l.id,
        cx: l.positionX,
        cy: l.positionY,
        range,
        alpha: Math.min(1, intensity * 0.55),
        brightPct: Math.max(0, (range - (l.attenuationMeters ?? 0) * PLACED_LIGHT_UNIT_PX) / range),
        colorHex: l.colorHex ?? '#ffc864',
        animation: l.animation ?? 'none',
        speed: l.animationSpeed ?? 0.5,
        strength: l.animationIntensity ?? 0.5,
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

      // Chroma turns the colour itself: white halo, the animation tints it.
      if (p.animation === 'chroma') p.colorHex = '#ffffff';
      const posKey = `${p.cx.toFixed(1)}|${p.cy.toFixed(1)}`;
      const shapeKey = `${p.range}|${p.alpha.toFixed(3)}|${p.brightPct.toFixed(3)}|${p.colorHex}|${p.animation}|${this._cachedWallsKey(p.id, p.cx, p.cy, p.range, walls)}`;

      const existing = map.get(p.id);
      if (existing) {
        existing.speed = p.speed;
        existing.strength = p.strength;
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
        time: 0, seed: Math.random() * 1000, speed: p.speed, strength: p.strength, state: freshState(),
        waveSprites: [], beamSprite: null, beamMask: null,
        posKey, shapeKey, range: p.range, animation: p.animation,
      };
      this._attachExtras(entry);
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
        const range = cellsToPx(t.character.visionRangeMeters, gridSize);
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
        const key = `${mode}|${range}`;
        if (existing?.label === key) {
          existing.position.set(cx, cy);
          continue;
        }
        existing?.destroy({ texture: true });
        const [r, g, b, a] = tintColor;
        const rt = makeGradientRT(this.app.renderer, range, r, g, b, a, 0.7);
        const sprite = new Sprite({ texture: rt, label: key });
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

  /** Extra sprites some animations need (same RT: still clipped by the walls). */
  private _attachExtras(entry: LightEntry): void {
    if (entry.animation === 'waves') {
      for (let i = 0; i < WAVE_COUNT; i++) {
        const w = new Sprite(entry.rt);
        w.blendMode = 'add';
        w.anchor.set(0.5);
        w.visible = false;
        entry.wrapper.addChild(w);
        entry.waveSprites.push(w);
      }
    }
    if (entry.animation === 'emergency') {
      const beam = new Sprite(entry.rt);
      beam.blendMode = 'add';
      beam.anchor.set(0.5);
      // Two opposite wedges of 50°, turned by the animation.
      const r = entry.range * GRADIENT_RT_SCALE * 1.1;
      const half = (25 * Math.PI) / 180;
      const mask = new Graphics();
      for (const base of [0, Math.PI]) {
        mask.moveTo(0, 0);
        mask.arc(0, 0, r, base - half, base + half);
        mask.lineTo(0, 0);
      }
      mask.fill({ color: 0xffffff });
      entry.wrapper.addChild(beam, mask);
      beam.mask = mask;
      entry.beamSprite = beam;
      entry.beamMask = mask;
    }
    if (this.reducedMotion) this._applyState(entry, null);
  }

  private _destroyLightEntry(entry: LightEntry): void {
    for (const w of entry.waveSprites) w.destroy({ texture: false });
    entry.beamSprite?.destroy({ texture: false });
    entry.beamMask?.destroy();
    entry.sprite.destroy({ texture: false });
    entry.rt.destroy(true);
    entry.wrapper.removeFromParent();
    entry.wrapper.destroy({ children: false });
  }

  destroy(): void {
    this.ticker.remove(this.tickFn);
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
