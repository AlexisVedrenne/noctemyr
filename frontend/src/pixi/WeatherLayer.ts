import {
  Container, Particle, ParticleContainer, Rectangle, Texture, TilingSprite, Graphics,
  type Application, type Ticker,
} from 'pixi.js';
import { setInverseMask } from './inverseMask';

export type WeatherType =
  | 'none'
  | 'rain_light'
  | 'rain_heavy'
  | 'storm'
  | 'fog'
  | 'wind'
  | 'snow'
  | 'blizzard'
  | 'sandstorm'
  | 'ash';

// Default wind angle per type (degrees, 0=down, +90=right, -90=left).
// Applied when no explicit angle is passed to setWeather.
export const DEFAULT_WIND_ANGLE: Record<WeatherType, number> = {
  none:       0,
  rain_light: -12,
  rain_heavy: -18,
  storm:      -22,
  fog:        0,
  wind:       90,
  snow:       -8,
  blizzard:   -60,
  sandstorm:  -90,
  ash:        -3,
};

type DimConfig = { color: number; maxAlpha: number };

const DIM: Partial<Record<WeatherType, DimConfig>> = {
  rain_light: { color: 0x050a18, maxAlpha: 0.14 },
  rain_heavy: { color: 0x030609, maxAlpha: 0.26 },
  storm:      { color: 0x020305, maxAlpha: 0.40 },
  fog:        { color: 0xc8d8e0, maxAlpha: 0.16 },
  wind:       { color: 0x050810, maxAlpha: 0.08 },
  snow:       { color: 0xd0e0f0, maxAlpha: 0.12 },
  blizzard:   { color: 0xc0d0e0, maxAlpha: 0.24 },
  sandstorm:  { color: 0x8b3d08, maxAlpha: 0.24 },
  ash:        { color: 0x080808, maxAlpha: 0.34 },
};

// ── Textures (drawn once on a canvas, cached per layer) ─────────────────────

function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d')!);
  return Texture.from(canvas);
}

/**
 * Seamless (tileable) fractal value noise: 4 octaves, each twice as fine and half as strong
 * (fBm). Scrolled as a tiling sprite it gives drifting fog banks, dust clouds, whiteout.
 * `lo` / `hi` set the contrast: below `lo` clear, above `hi` thick.
 */
export function noiseTexture(size: number, lo: number, hi: number): Texture {
  const out = new Float32Array(size * size);
  let amp = 1;
  let total = 0;
  for (const period of [4, 8, 16, 32]) {
    const lattice = Float32Array.from({ length: period * period }, () => Math.random());
    const cell = size / period;
    for (let y = 0; y < size; y++) {
      const gy = y / cell;
      const y0 = Math.floor(gy) % period;
      const y1 = (y0 + 1) % period;
      const fy = gy - Math.floor(gy);
      const sy = fy * fy * (3 - 2 * fy);
      for (let x = 0; x < size; x++) {
        const gx = x / cell;
        const x0 = Math.floor(gx) % period;
        const x1 = (x0 + 1) % period;
        const fx = gx - Math.floor(gx);
        const sx = fx * fx * (3 - 2 * fx);
        const top = lattice[y0 * period + x0]! + (lattice[y0 * period + x1]! - lattice[y0 * period + x0]!) * sx;
        const bottom = lattice[y1 * period + x0]! + (lattice[y1 * period + x1]! - lattice[y1 * period + x0]!) * sx;
        out[y * size + x]! += (top + (bottom - top) * sy) * amp;
      }
    }
    total += amp;
    amp *= 0.5;
  }
  return canvasTexture(size, size, (ctx) => {
    const img = ctx.createImageData(size, size);
    for (let i = 0; i < out.length; i++) {
      const v = Math.min(1, Math.max(0, (out[i]! / total - lo) / (hi - lo)));
      const a = v * v * (3 - 2 * v);
      img.data[i * 4] = 255;
      img.data[i * 4 + 1] = 255;
      img.data[i * 4 + 2] = 255;
      img.data[i * 4 + 3] = Math.round(a * 255);
    }
    ctx.putImageData(img, 0, 0);
  });
}

/** Faint vertical streaks wrapping top to bottom: a "sheet" of rain seen from above. */
function streakTexture(size: number, count: number): Texture {
  return canvasTexture(size, size, (ctx) => {
    for (let i = 0; i < count; i++) {
      const x = Math.random() * size;
      const len = 30 + Math.random() * 110;
      const y = Math.random() * size;
      const a = 0.05 + Math.random() * 0.2;
      for (const oy of [y, y - size]) {
        const g = ctx.createLinearGradient(0, oy, 0, oy + len);
        g.addColorStop(0, 'rgba(255,255,255,0)');
        g.addColorStop(1, `rgba(255,255,255,${a})`);
        ctx.fillStyle = g;
        ctx.fillRect(x, oy, 1 + Math.random(), len);
      }
    }
  });
}

/** Soft round dot (snow, dust, embers). */
function dotTexture(size: number, rgb: string, center: number): Texture {
  return canvasTexture(size, size, (ctx) => {
    const r = size / 2;
    const g = ctx.createRadialGradient(r, r, 0, r, r, r);
    g.addColorStop(0, `rgba(${rgb},${center})`);
    g.addColorStop(0.45, `rgba(${rgb},${center * 0.7})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  });
}

// ── Particles ────────────────────────────────────────────────────────────────

/** One moving particle: drift along the wind, sway across it, spin, flicker. */
interface Mover {
  p: Particle;
  vx: number;
  vy: number;
  /** Sideways sway (px per frame at 60 fps), across the wind. */
  swayAmp: number;
  swayFreq: number;
  phase: number;
  spin: number;
  /** 0 = steady alpha; up to 1 = pulses (embers). */
  flicker: number;
  baseAlpha: number;
}

/** A set of particles sharing one texture (one draw call). */
interface MoverSet {
  pc: ParticleContainer;
  movers: Mover[];
  /** How much the gusts speed this set up (0 = not at all). */
  gusty: number;
  flickers: boolean;
}

/** Spawn values for one particle; `z` = depth (0 far, 1 near): size, alpha, speed scale with it. */
interface Spawn {
  vx: number;
  vy: number;
  alpha: number;
  scaleX: number;
  scaleY: number;
  rotation?: number;
  tint?: number;
  swayAmp?: number;
  swayFreq?: number;
  spin?: number;
  flicker?: number;
}

/** A ripple where a raindrop hits the ground (seen from above): grows and fades, then moves. */
interface Ripple {
  p: Particle;
  t: number;
  delay: number;
  dur: number;
  size: number;
}

/** A tiling sheet scrolled along the wind (rain curtains, fog banks, dust, whiteout). */
interface Sheet {
  sprite: TilingSprite;
  /** Scroll speed in the sheet's own frame (px per frame at 60 fps). */
  sx: number;
  sy: number;
  baseAlpha: number;
  /** Alpha swings with the gusts (0 = steady). */
  gustAlpha: number;
  /** Slow breathing of the alpha (fog). */
  breathe: number;
}

interface Strike {
  t: number;
  strokes: number[];
  peak: number;
  bolt: boolean;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);

/** How long a bolt stays visible after its last stroke (ms). */
const BOLT_AFTERGLOW_MS = 550;

/** Colour between `a` and `b` (0xRRGGBB) at `t` 0..1. */
function lerpColor(a: number, b: number, t: number): number {
  const ch = (shift: number) => Math.round(((a >> shift) & 255) + ((((b >> shift) & 255) - ((a >> shift) & 255)) * t));
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/** What a scene needs from its layer: the screen size and the shared textures. */
interface SceneEnv {
  W: number;
  H: number;
  tex: (key: string, make: () => Texture) => Texture;
  thunder: (delayMs: number) => void;
}

/**
 * One weather (type, intensity, wind) with its own container: particles in depth layers (size,
 * alpha and speed grow with nearness), gusts that make the wind rise and fall, tiling sheets of
 * fractal noise for fog, dust and whiteout, rain curtains and ground ripples, branching
 * lightning with glow and return strokes. Drawn from textures made once by the layer.
 */
class WeatherScene {
  /** What stays under a roof: dim veil (except fog's). */
  readonly air = new Container();
  /** What falls, flies or drifts (rain, snow, dust, leaves, ash and its smoke, fog): masked under the roofs. */
  readonly fall = new Container();
  /** Above everything: lightning flash and bolt (light comes in through the windows). */
  readonly top = new Container();

  private env: SceneEnv;

  private sets: MoverSet[] = [];
  private sheets: Sheet[] = [];
  private ripples: Ripple[] = [];
  private rippleContainer: ParticleContainer | null = null;
  private gustSets: Container[] = [];
  private flashOverlay: Graphics | null = null;
  private boltGraphics: Graphics | null = null;

  private currentType: WeatherType = 'none';
  private currentIntensity = 0.5;
  private currentWindAngle = 0;

  private time = Math.random() * 60000;
  private lightningTimer = 0;
  private lightningInterval = 12000;
  private strike: Strike | null = null;

  constructor(env: SceneEnv, type: WeatherType, intensity: number, windAngle: number) {
    this.env = env;
    this.currentType = type;
    this.currentIntensity = intensity;
    this.currentWindAngle = windAngle;
    this._build();
  }

  private get W(): number { return this.env.W; }
  private get H(): number { return this.env.H; }

  destroy(): void {
    this._clear();
    for (const c of [this.air, this.fall, this.top]) c.destroy({ children: true });
  }

  /** Fade of the whole weather (0..1). */
  set alpha(a: number) {
    this.air.alpha = a;
    this.fall.alpha = a;
    this.top.alpha = a;
  }

  private _tex(key: string, make: () => Texture): Texture {
    return this.env.tex(key, make);
  }

  /** Wind direction in radians (0 = down the screen). */
  private get rad(): number { return (this.currentWindAngle * Math.PI) / 180; }
  /** Unit vector of the wind on screen. */
  private get dir(): [number, number] { return [Math.sin(this.rad), Math.cos(this.rad)]; }
  /** Particle / sheet rotation that turns a downward texture along the wind. */
  private get along(): number { return -this.rad; }

  /** Gust strength 0..1: slow swells plus quicker puffs, never in step (sum of sines). */
  private gust(): number {
    const t = this.time;
    const v = Math.sin(t * 0.00031) * 0.55 + Math.sin(t * 0.00087 + 1.3) * 0.3 + Math.sin(t * 0.0021 + 2.1) * 0.15;
    return 0.5 + 0.5 * v;
  }

  // ── Build ─────────────────────────────────────────────────────────────────

  private _clear(): void {
    for (const c of [this.air, this.fall, this.top]) {
      for (const child of c.removeChildren()) child.destroy({ children: true });
    }
    this.sets = [];
    this.sheets = [];
    this.ripples = [];
    this.rippleContainer = null;
    this.gustSets = [];
    this.flashOverlay = null;
    this.boltGraphics = null;
    this.strike = null;
  }

  private _build(): void {
    if (this.currentType === 'none') return;

    const dim = DIM[this.currentType];
    if (dim) {
      // Fog's pale veil is the fog itself: cut under the roofs like it (the user's choice).
      (this.currentType === 'fog' ? this.fall : this.air).addChild(new Graphics()
        .rect(0, 0, this.W, this.H)
        .fill({ color: dim.color, alpha: dim.maxAlpha * this.currentIntensity }));
    }

    const I = this.currentIntensity;
    const [dx, dy] = this.dir;

    switch (this.currentType) {
      case 'rain_light':
        this._rain(90 + Math.round(170 * I), 11 + 7 * I, 0.6, Math.round(10 + 25 * I));
        break;
      case 'rain_heavy':
        this._sheet(this._tex('streaks', () => streakTexture(256, 140)), 0xb8cce8, 0.22 + 0.25 * I, 0, 14 + 8 * I, 0.7, { x: 1, y: 1 });
        this._rain(220 + Math.round(230 * I), 17 + 9 * I, 1, Math.round(30 + 50 * I));
        break;
      case 'storm':
        this._sheet(this._tex('streaks', () => streakTexture(256, 140)), 0xaec2e0, 0.3 + 0.3 * I, 0, 18 + 10 * I, 1, { x: 1, y: 1 });
        this._rain(280 + Math.round(280 * I), 20 + 11 * I, 1.3, Math.round(40 + 60 * I));
        this._lightning();
        break;
      case 'fog': {
        // Two banks of fractal noise drifting apart: depth without a single flat veil.
        const soft = this._tex('noise-fog', () => noiseTexture(256, 0.36, 0.82));
        const fine = this._tex('noise-fine', () => noiseTexture(256, 0.42, 0.86));
        const drift = 0.25 + 0.35 * I;
        this._sheet(soft, 0xdfe7ec, 0.2 + 0.3 * I, dx * drift * 0.6, dy * drift * 0.6, 0, { x: 3.2, y: 3.2 }, 0.12, true);
        this._sheet(fine, 0xe9eff2, 0.1 + 0.2 * I, -dy * drift * 0.4 + dx * drift, dx * drift * 0.4 + dy * drift, 0, { x: 1.7, y: 1.7 }, 0.18, true);
        break;
      }
      case 'wind': {
        // Gust lines, leaves and dust that follow the wind and its gusts.
        const streaks = this._set(this._tex('wind', () => canvasTexture(48, 2, (ctx) => {
          const g = ctx.createLinearGradient(0, 0, 48, 0);
          g.addColorStop(0, 'rgba(225,230,235,0)');
          g.addColorStop(0.5, 'rgba(225,230,235,0.6)');
          g.addColorStop(1, 'rgba(225,230,235,0)');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, 48, 2);
        })), Math.round(40 + 90 * I), 1.2, false, false, (z) => {
          const s = (6 + 12 * I) * (0.6 + 0.6 * z);
          return { vx: dx * s, vy: dy * s, alpha: 0.15 + 0.45 * z, scaleX: 1 + 3 * z * I, scaleY: 1, rotation: Math.atan2(dy, dx) };
        });
        this.gustSets.push(streaks);
        const leaf = this._tex('leaf', () => canvasTexture(12, 7, (ctx) => {
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.ellipse(6, 3.5, 5.5, 3, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(0,0,0,0.35)';
          ctx.beginPath();
          ctx.moveTo(1, 3.5);
          ctx.lineTo(11, 3.5);
          ctx.stroke();
        }));
        const tints = [0x9c6b2f, 0xb58a3c, 0x6f7d32, 0x8a4b2a, 0xa65a24];
        this._set(leaf, Math.round(10 + 34 * I), 1.1, true, false, (z) => {
          const s = (3 + 7 * I) * (0.5 + 0.7 * z);
          const sc = 0.7 + 0.9 * z;
          return {
            vx: dx * s, vy: dy * s, alpha: 0.55 + 0.4 * z, scaleX: sc, scaleY: sc,
            rotation: Math.random() * Math.PI * 2, tint: tints[Math.floor(Math.random() * tints.length)]!,
            swayAmp: rand(0.6, 1.8), swayFreq: rand(0.002, 0.005), spin: rand(-0.12, 0.12),
          };
        });
        this._set(this._tex('dust', () => dotTexture(6, '205,190,160', 0.8)), Math.round(30 + 60 * I), 1, false, false, (z) => {
          const s = (4 + 9 * I) * (0.5 + 0.7 * z);
          return { vx: dx * s, vy: dy * s, alpha: 0.2 + 0.4 * z, scaleX: 0.4 + z, scaleY: 0.4 + z, swayAmp: 0.4, swayFreq: rand(0.003, 0.006) };
        });
        break;
      }
      case 'snow':
        if (I > 0.6) this._sheet(this._tex('noise-soft', () => noiseTexture(256, 0.3, 0.78)), 0xf2f6fa, (I - 0.6) * 0.5, dx * 0.6, dy * 0.6, 0.4, { x: 2.5, y: 2.5 }, 0.1, true);
        this._set(this._tex('snow', () => dotTexture(8, '255,255,255', 1)), Math.round(60 + 150 * I), 0.5, false, false, (z) => {
          const s = 0.5 + 1.6 * z;
          const sc = 0.5 + 1.9 * z;
          return {
            vx: dx * s, vy: dy * s, alpha: 0.35 + 0.6 * z, scaleX: sc, scaleY: sc,
            swayAmp: 0.3 + 0.9 * z, swayFreq: rand(0.0012, 0.003),
          };
        });
        break;
      case 'blizzard': {
        // Whiteout bands racing along the wind, flakes stretched by their speed.
        const haze = this._tex('noise-soft', () => noiseTexture(256, 0.3, 0.78));
        this._sheet(haze, 0xeef3f8, 0.16 + 0.24 * I, 0, 6 + 10 * I, 0.9, { x: 2.2, y: 6 });
        this._sheet(haze, 0xffffff, 0.08 + 0.14 * I, 0, 10 + 14 * I, 1, { x: 1.4, y: 4 });
        this._set(this._tex('snow', () => dotTexture(8, '255,255,255', 1)), Math.round(140 + 260 * I), 1.2, false, false, (z) => {
          const s = (2.5 + 8 * I) * (0.5 + 0.8 * z);
          const sc = 0.35 + 1.3 * z;
          return {
            vx: dx * s, vy: dy * s, alpha: 0.4 + 0.55 * z, scaleX: sc, scaleY: sc * (1 + 1.8 * z * I),
            rotation: this.along, swayAmp: 0.6 + 1.2 * z, swayFreq: rand(0.002, 0.005),
          };
        });
        break;
      }
      case 'sandstorm': {
        const dust = this._tex('noise-dust', () => noiseTexture(256, 0.25, 0.85));
        this._sheet(dust, 0xc98a48, 0.2 + 0.28 * I, 0, 5 + 9 * I, 0.8, { x: 2.6, y: 7 });
        this._sheet(dust, 0xe0ad6c, 0.1 + 0.18 * I, 0, 9 + 13 * I, 1, { x: 1.5, y: 5 });
        this._set(this._tex('grain', () => dotTexture(6, '215,165,90', 0.9)), Math.round(120 + 220 * I), 1.3, false, false, (z) => {
          const s = (6 + 12 * I) * (0.5 + 0.8 * z);
          const sc = 0.4 + 1.4 * z;
          return {
            vx: dx * s, vy: dy * s, alpha: 0.3 + 0.55 * z, scaleX: sc, scaleY: sc * (1 + 3 * z * I),
            rotation: this.along, swayAmp: 0.8, swayFreq: rand(0.003, 0.007),
          };
        });
        break;
      }
      case 'ash': {
        // Grey flakes that flutter down, and a few embers glowing in and out.
        const flake = this._tex('ash', () => canvasTexture(10, 10, (ctx) => {
          ctx.fillStyle = 'rgba(95,90,86,0.95)';
          ctx.beginPath();
          const n = 6;
          for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2;
            const r = 2.5 + Math.random() * 2.3;
            if (i === 0) ctx.moveTo(5 + Math.cos(a) * r, 5 + Math.sin(a) * r);
            else ctx.lineTo(5 + Math.cos(a) * r, 5 + Math.sin(a) * r);
          }
          ctx.closePath();
          ctx.fill();
        }));
        this._sheet(this._tex('noise-soft', () => noiseTexture(256, 0.3, 0.78)), 0x3b3632, 0.12 + 0.2 * I, dx * 0.3, dy * 0.3, 0, { x: 2.8, y: 2.8 }, 0.15, true);
        this._set(flake, Math.round(70 + 170 * I), 0.4, true, false, (z) => {
          const s = 0.4 + 1.2 * z;
          const sc = 0.6 + 1.6 * z;
          return {
            vx: dx * s, vy: dy * s, alpha: 0.35 + 0.55 * z, scaleX: sc, scaleY: sc * rand(0.6, 1),
            rotation: Math.random() * Math.PI * 2, swayAmp: 0.4 + 0.9 * z, swayFreq: rand(0.0015, 0.0035), spin: rand(-0.04, 0.04),
          };
        });
        const embers = this._set(this._tex('ember', () => dotTexture(16, '255,150,60', 1)), Math.round(10 + 30 * I), 0.3, false, true, (z) => {
          const s = 0.3 + 0.9 * z;
          const sc = 0.4 + 0.8 * z;
          return {
            vx: dx * s, vy: dy * s, alpha: 0.6 + 0.4 * z, scaleX: sc, scaleY: sc,
            swayAmp: 0.6 + 0.8 * z, swayFreq: rand(0.002, 0.004), flicker: rand(0.5, 0.9),
          };
        });
        embers.blendMode = 'add';
        break;
      }
    }
  }

  /**
   * Particles sharing one texture, spread over the screen in depth (z random, more far than
   * near). Returns the container (its alpha can follow the gusts).
   */
  private _set(tex: Texture, count: number, gusty: number, spins: boolean, flickers: boolean, make: (z: number) => Spawn): ParticleContainer {
    const pc = new ParticleContainer({
      texture: tex,
      boundsArea: new Rectangle(0, 0, this.W, this.H),
      dynamicProperties: { position: true, rotation: spins, color: flickers, vertex: false, uvs: false },
    });
    const movers: Mover[] = [];
    for (let i = 0; i < count; i++) {
      const z = Math.pow(Math.random(), 1.6);
      const s = make(z);
      const p = new Particle({
        texture: tex,
        x: Math.random() * (this.W + 120) - 60,
        y: Math.random() * (this.H + 120) - 60,
        alpha: s.alpha,
        scaleX: s.scaleX,
        scaleY: s.scaleY,
        rotation: s.rotation ?? 0,
        tint: s.tint ?? 0xffffff,
        anchorX: 0.5,
        anchorY: 0.5,
      });
      pc.particleChildren.push(p);
      movers.push({
        p, vx: s.vx, vy: s.vy,
        swayAmp: s.swayAmp ?? 0, swayFreq: s.swayFreq ?? 0, phase: Math.random() * Math.PI * 2,
        spin: s.spin ?? 0, flicker: s.flicker ?? 0, baseAlpha: s.alpha,
      });
    }
    // Static properties are uploaded on update() only.
    pc.update();
    this.fall.addChild(pc);
    this.sets.push({ pc, movers, gusty, flickers });
    return pc;
  }

  /** Rain: streaks in depth (near = longer, brighter, faster) plus ripples on the ground. */
  private _rain(count: number, speed: number, gusty: number, ripples: number): void {
    const [dx, dy] = this.dir;
    const tex = this._tex('rain', () => canvasTexture(2, 24, (ctx) => {
      const g = ctx.createLinearGradient(0, 0, 0, 24);
      g.addColorStop(0, 'rgba(180,210,255,0)');
      g.addColorStop(1, 'rgba(200,222,255,0.9)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 2, 24);
    }));
    this._set(tex, count, gusty, false, false, (z) => {
      const s = speed * (0.55 + 0.65 * z);
      return { vx: dx * s, vy: dy * s, alpha: 0.2 + 0.65 * z, scaleX: 0.6 + 0.6 * z, scaleY: 0.5 + 1 * z, rotation: this.along };
    });
    this._ripples(ripples);
  }

  private _ripples(count: number): void {
    if (count <= 0) return;
    const tex = this._tex('ripple', () => canvasTexture(32, 32, (ctx) => {
      ctx.strokeStyle = 'rgba(210,228,255,0.9)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(16, 16, 13, 0, Math.PI * 2);
      ctx.stroke();
    }));
    const pc = new ParticleContainer({
      texture: tex,
      boundsArea: new Rectangle(0, 0, this.W, this.H),
      dynamicProperties: { position: true, vertex: true, color: true, rotation: false, uvs: false },
    });
    for (let i = 0; i < count; i++) {
      const p = new Particle({ texture: tex, x: Math.random() * this.W, y: Math.random() * this.H, alpha: 0, anchorX: 0.5, anchorY: 0.5, scaleX: 0.1, scaleY: 0.1 });
      pc.particleChildren.push(p);
      this.ripples.push({ p, t: 0, delay: Math.random() * 900, dur: rand(320, 520), size: rand(0.35, 0.8) });
    }
    pc.update();
    this.rippleContainer = pc;
    this.fall.addChild(pc);
  }

  /**
   * A tiling sheet bigger than the screen's diagonal, turned along the wind (unless `still`),
   * scrolled in its own frame: rain curtains, dust bands, whiteout, fog banks.
   */
  private _sheet(tex: Texture, tint: number, alpha: number, sx: number, sy: number, gustAlpha: number, scale: { x: number; y: number }, breathe = 0, still = false, inAir = false): void {
    const d = Math.ceil(Math.hypot(this.W, this.H)) + 64;
    const sprite = new TilingSprite({ texture: tex, width: d, height: d });
    sprite.anchor.set(0.5);
    sprite.position.set(this.W / 2, this.H / 2);
    sprite.rotation = still ? 0 : this.along;
    sprite.tint = tint;
    sprite.alpha = alpha;
    sprite.tileScale.set(scale.x, scale.y);
    sprite.tilePosition.set(Math.random() * 256, Math.random() * 256);
    (inAir ? this.air : this.fall).addChild(sprite);
    this.sheets.push({ sprite, sx, sy, baseAlpha: alpha, gustAlpha, breathe });
  }

  // ── Lightning ──────────────────────────────────────────────────────────────

  private _lightning(): void {
    this.flashOverlay = new Graphics().rect(0, 0, this.W, this.H).fill({ color: 0x9fb4d8 });
    this.flashOverlay.blendMode = 'add';
    this.flashOverlay.alpha = 0;
    this.top.addChild(this.flashOverlay);
    this.boltGraphics = new Graphics();
    this.boltGraphics.blendMode = 'add';
    this.boltGraphics.alpha = 0;
    this.top.addChild(this.boltGraphics);
    this.lightningTimer = 0;
    this.lightningInterval = 6000 + Math.random() * 14000;
  }

  /** Midpoint displacement: each half is pushed sideways by half the previous push. */
  private _boltPath(x1: number, y1: number, x2: number, y2: number, disp: number, out: number[][]): void {
    if (disp < 5) {
      out.push([x1, y1, x2, y2]);
      return;
    }
    const len = Math.hypot(x2 - x1, y2 - y1) || 1;
    const nx = -(y2 - y1) / len;
    const ny = (x2 - x1) / len;
    const off = (Math.random() - 0.5) * disp;
    const mx = (x1 + x2) / 2 + nx * off;
    const my = (y1 + y2) / 2 + ny * off;
    this._boltPath(x1, y1, mx, my, disp / 2, out);
    this._boltPath(mx, my, x2, y2, disp / 2, out);
  }

  /** A bolt with forks, drawn three times (wide faint glow, halo, bright core). */
  private _drawBolt(): void {
    const g = this.boltGraphics;
    if (!g) return;
    g.clear();
    const x1 = this.W * rand(0.15, 0.85);
    const x2 = x1 + rand(-0.25, 0.25) * this.W;
    const y2 = this.H * rand(0.5, 0.95);
    const main: number[][] = [];
    this._boltPath(x1, -20, x2, y2, Math.min(this.W, this.H) * 0.35, main);
    const forks: number[][][] = [];
    const nForks = 1 + Math.floor(Math.random() * 3);
    for (let f = 0; f < nForks; f++) {
      const seg = main[Math.floor(rand(0.2, 0.7) * main.length)]!;
      const [sx, sy] = [seg[2]!, seg[3]!];
      const ang = Math.atan2(y2 + 20, x2 - x1) + rand(-0.9, 0.9);
      const l = Math.hypot(this.W, this.H) * rand(0.08, 0.2);
      const out: number[][] = [];
      this._boltPath(sx, sy, sx + Math.cos(ang) * l, sy + Math.sin(ang) * l, l * 0.45, out);
      forks.push(out);
    }
    const stroke = (path: number[][], width: number, color: number, alpha: number) => {
      for (const [ax, ay, bx, by] of path) g.moveTo(ax!, ay!).lineTo(bx!, by!);
      g.stroke({ color, width, alpha, cap: 'round', join: 'round' });
    };
    stroke(main, 14, 0x6f8fd0, 0.12);
    for (const f of forks) stroke(f, 7, 0x6f8fd0, 0.1);
    stroke(main, 5, 0xa9c3ff, 0.45);
    for (const f of forks) stroke(f, 2.5, 0xa9c3ff, 0.35);
    stroke(main, 1.8, 0xffffff, 1);
    for (const f of forks) stroke(f, 1, 0xf2f6ff, 0.8);
  }

  /**
   * One strike: one to three return strokes in the same channel (the flicker of real
   * lightning), always with a visible bolt (on a map the eye must catch it: choice of the user).
   */
  private _triggerLightning(): void {
    const strokes = [0];
    const n = Math.random() < 0.35 ? 1 : Math.random() < 0.6 ? 2 : 3;
    for (let i = 1; i < n; i++) strokes.push(strokes[i - 1]! + rand(60, 140));
    this.strike = { t: 0, strokes, peak: rand(0.35, 0.55), bolt: true };
    this._drawBolt();
    // A close storm: the clap follows the flash almost at once (a long gap read as a lag).
    const delay = 100 + Math.random() * 400;
    const thunder = this.env.thunder;
    setTimeout(() => thunder(delay), delay);
  }

  private _stepLightning(dt: number, active: boolean): void {
    if (!this.flashOverlay || !this.boltGraphics) return;
    if (!this.strike) {
      // A weather fading out strikes no more.
      if (!active) return;
      this.lightningTimer += dt;
      if (this.lightningTimer >= this.lightningInterval) {
        this.lightningTimer = 0;
        this.lightningInterval = 6000 + Math.random() * 14000;
        this._triggerLightning();
      }
      return;
    }
    const s = this.strike;
    s.t += dt;
    let flash = 0;
    let bolt = 0;
    s.strokes.forEach((at, i) => {
      if (s.t < at) return;
      const e = s.t - at;
      const fall = i === 0 ? 1 : 0.75;
      flash = Math.max(flash, s.peak * fall * Math.exp(-e / 70));
      bolt = Math.max(bolt, fall * Math.exp(-e / 120));
    });
    // Afterglow: once the last stroke has struck, the bolt stays about half a second, from
    // white to pale blue, fading out (an image left on the eye) — the flash itself stays short.
    const last = s.strokes[s.strokes.length - 1]!;
    const u = Math.min(1, Math.max(0, (s.t - last) / BOLT_AFTERGLOW_MS));
    if (s.t >= last) bolt = Math.max(bolt, 0.75 * Math.pow(1 - u, 1.6));
    this.boltGraphics.tint = lerpColor(0xffffff, 0x9db8ff, u);
    this.flashOverlay.alpha = flash;
    this.boltGraphics.alpha = s.bolt ? bolt : 0;
    if (s.t > last + BOLT_AFTERGLOW_MS + 50) {
      this.flashOverlay.alpha = 0;
      this.boltGraphics.alpha = 0;
      this.strike = null;
    }
  }

  // ── Tick ──────────────────────────────────────────────────────────────────

  /** One frame (`dt` in ms); `active` = the weather in place, not one fading out. */
  step(dt: number, active: boolean): void {
    const k = dt / (1000 / 60);
    this.time += dt;
    const gust = this.gust();
    const t = this.time;
    const [dx, dy] = this.dir;
    // Across the wind, for the sway.
    const px = dy;
    const py = -dx;
    const W = this.W;
    const H = this.H;

    for (const set of this.sets) {
      const mul = 1 + set.gusty * (gust - 0.4);
      for (const m of set.movers) {
        const p = m.p;
        const sway = m.swayAmp ? m.swayAmp * Math.cos(t * m.swayFreq + m.phase) : 0;
        p.x += (m.vx * mul + px * sway) * k;
        p.y += (m.vy * mul + py * sway) * k;
        if (m.spin) p.rotation += m.spin * k;
        if (m.flicker) {
          const pulse = 0.5 + 0.5 * Math.sin(t * m.swayFreq * 3 + m.phase * 2);
          p.alpha = m.baseAlpha * (1 - m.flicker + m.flicker * pulse);
        }
        // Wrap around: out one side, back in on the other.
        if (p.y > H + 40) { p.y = -30; p.x = Math.random() * (W + 120) - 60; }
        else if (p.y < -40) { p.y = H + 30; p.x = Math.random() * (W + 120) - 60; }
        if (p.x > W + 60) { p.x = -50; p.y = Math.random() * H; }
        else if (p.x < -60) { p.x = W + 50; p.y = Math.random() * H; }
      }
    }

    for (const pc of this.gustSets) pc.alpha = 0.35 + 0.65 * gust;

    for (const sh of this.sheets) {
      const mul = 1 + 0.6 * (gust - 0.4);
      sh.sprite.tilePosition.x += sh.sx * mul * k;
      sh.sprite.tilePosition.y += sh.sy * mul * k;
      let a = sh.baseAlpha;
      if (sh.gustAlpha) a *= 1 - sh.gustAlpha + sh.gustAlpha * gust * 1.4;
      if (sh.breathe) a *= 1 + sh.breathe * Math.sin(t * 0.0004 + sh.baseAlpha * 10);
      sh.sprite.alpha = Math.max(0, Math.min(1, a));
    }

    if (this.ripples.length) {
      for (const r of this.ripples) {
        r.t += dt;
        const p = r.p;
        if (r.t < r.delay) { p.alpha = 0; continue; }
        const u = (r.t - r.delay) / r.dur;
        if (u >= 1) {
          r.t = 0;
          r.delay = Math.random() * 700;
          p.x = Math.random() * W;
          p.y = Math.random() * H;
          p.alpha = 0;
          continue;
        }
        const s = r.size * (0.15 + 0.85 * u);
        p.scaleX = s;
        p.scaleY = s;
        p.alpha = 0.7 * Math.pow(1 - u, 1.5);
      }
    }

    this._stepLightning(dt, active);
  }
}

/** Length of the cross-fade between two weathers (ms). */
const FADE_MS = 1500;

/**
 * Screen-space weather above the map. Every change (on, off, another weather, another
 * intensity or wind) cross-fades: the old weather fades out while the new one fades in, both
 * still moving. Textures are made once and shared by the weathers.
 */
export class WeatherLayer {
  readonly container: Container;

  private app: Application;
  private airRoot = new Container();
  /** Masked by the roofs (inverse mask): nothing falls under a roof. */
  private fallRoot = new Container();
  private topRoot = new Container();
  private scenes: { scene: WeatherScene; p: number; target: 0 | 1 }[] = [];
  private type: WeatherType = 'none';
  private intensity = 0.5;
  private windAngle = 0;
  private builtW = 0;
  private builtH = 0;
  private tickFn: ((t: Ticker) => void) | null = null;
  private texCache = new Map<string, Texture>();

  /** Called when lightning strikes. */
  onThunder: ((delayMs: number) => void) | null = null;

  constructor(app: Application) {
    this.app = app;
    this.container = new Container();
    this.container.label = 'WeatherLayer';
    this.container.addChild(this.airRoot, this.fallRoot, this.topRoot);
    // Screen-space: child of stage, above viewport
    app.stage.addChild(this.container);
  }

  /**
   * Roofs: `mask` = their polygons drawn in map space (a Graphics inside the viewport, so it
   * follows pan and zoom); rain, snow, dust, leaves and ash are cut out under them. null = none.
   */
  setRoofMask(mask: Container | null): void {
    setInverseMask(this.fallRoot, mask);
  }

  setWeather(type: WeatherType, intensity: number, windAngle?: number | null): void {
    const angle = windAngle != null ? windAngle : DEFAULT_WIND_ANGLE[type] ?? 0;
    const i = Math.max(0, Math.min(1, intensity));
    if (type === this.type && i === this.intensity && angle === this.windAngle) return;
    // The very first weather of the page appears at once (no fade from nothing on load).
    const fade = this.builtW > 0;
    this.type = type;
    this.intensity = i;
    this.windAngle = angle;
    this._switch(fade);
  }

  destroy(): void {
    this._stopTick();
    for (const s of this.scenes) s.scene.destroy();
    this.scenes = [];
    for (const tex of this.texCache.values()) tex.destroy(true);
    this.texCache.clear();
    this.container.destroy({ children: true });
  }

  /** Fade the weathers in place out and the new one in (`fade` false: at once). */
  private _switch(fade: boolean): void {
    if (!fade) {
      for (const s of this.scenes) s.scene.destroy();
      this.scenes = [];
    }
    for (const s of this.scenes) s.target = 0;
    this.builtW = this.app.screen.width;
    this.builtH = this.app.screen.height;
    if (this.type !== 'none') {
      const env: SceneEnv = {
        W: this.builtW,
        H: this.builtH,
        tex: (key, make) => {
          let tex = this.texCache.get(key);
          if (!tex) {
            tex = make();
            this.texCache.set(key, tex);
          }
          return tex;
        },
        thunder: (delay) => this.onThunder?.(delay),
      };
      const scene = new WeatherScene(env, this.type, this.intensity, this.windAngle);
      scene.alpha = fade ? 0 : 1;
      this.airRoot.addChild(scene.air);
      this.fallRoot.addChild(scene.fall);
      this.topRoot.addChild(scene.top);
      this.scenes.push({ scene, p: fade ? 0 : 1, target: 1 });
    }
    this._startTick();
  }

  private _startTick(): void {
    if (this.tickFn || !this.scenes.length) return;
    const tick = (ticker: Ticker) => {
      // The canvas was resized: lay the weather out again on the new screen, at once.
      if (this.app.screen.width !== this.builtW || this.app.screen.height !== this.builtH) {
        this._switch(false);
        return;
      }
      const dt = Math.min(ticker.deltaMS, 100);
      for (const s of [...this.scenes]) {
        if (s.p !== s.target) {
          s.p = s.target ? Math.min(1, s.p + dt / FADE_MS) : Math.max(0, s.p - dt / FADE_MS);
          s.scene.alpha = s.p * s.p * (3 - 2 * s.p);
        }
        if (s.target === 0 && s.p <= 0) {
          s.scene.destroy();
          this.scenes.splice(this.scenes.indexOf(s), 1);
          continue;
        }
        s.scene.step(dt, s.target === 1);
      }
      if (!this.scenes.length) this._stopTick();
    };
    this.tickFn = tick;
    this.app.ticker.add(tick);
  }

  private _stopTick(): void {
    if (this.tickFn) {
      this.app.ticker.remove(this.tickFn);
      this.tickFn = null;
    }
  }
}
