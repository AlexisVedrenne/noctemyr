import { Container, Particle, ParticleContainer, Texture, Graphics, type Application, type Ticker } from 'pixi.js';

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

interface WeatherParticle {
  p: Particle;
  vx: number;
  vy: number;
}

type DimConfig = { color: number; maxAlpha: number };

const DIM: Partial<Record<WeatherType, DimConfig>> = {
  rain_light: { color: 0x050a18, maxAlpha: 0.14 },
  rain_heavy: { color: 0x030609, maxAlpha: 0.26 },
  storm:      { color: 0x020305, maxAlpha: 0.40 },
  fog:        { color: 0xc8d8e0, maxAlpha: 0.38 },
  wind:       { color: 0x050810, maxAlpha: 0.08 },
  snow:       { color: 0xd0e0f0, maxAlpha: 0.14 },
  blizzard:   { color: 0xc0d0e0, maxAlpha: 0.32 },
  sandstorm:  { color: 0x8b3d08, maxAlpha: 0.45 },
  ash:        { color: 0x080808, maxAlpha: 0.38 },
};

function makeCanvasTexture(draw: (ctx: CanvasRenderingContext2D) => void, w: number, h: number): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d')!);
  return Texture.from(canvas);
}

/** Spawn-time parameters for one particle. */
interface SpawnSpec {
  x: number;
  y: number;
  vx: number;
  vy: number;
  alpha: number;
  scaleX?: number;
  scaleY?: number;
  rotation?: number;
}

export class WeatherLayer {
  readonly container: Container;

  private app: Application;

  private particles: WeatherParticle[] = [];
  private particleContainer: ParticleContainer | null = null;
  private dimOverlay: Graphics | null = null;
  private fogOverlay: Graphics | null = null;
  private flashOverlay: Graphics | null = null;
  private boltGraphics: Graphics | null = null;

  private currentType: WeatherType = 'none';
  private currentIntensity = 0.5;
  private currentWindAngle = 0;

  private tickFn: ((t: Ticker) => void) | null = null;
  private fogPhase = 0;
  private lightningTimer = 0;
  private lightningInterval = 12000;
  private lightningPhase: 'none' | 'active' = 'none';
  private lightningPhaseTimer = 0;

  private texCache = new Map<string, Texture>();

  /** Called when lightning strikes. */
  onThunder: ((delayMs: number) => void) | null = null;

  constructor(app: Application) {
    this.app = app;
    this.container = new Container();
    this.container.label = 'WeatherLayer';
    // Screen-space: child of stage, above viewport
    app.stage.addChild(this.container);
  }

  // ── Dimensions ────────────────────────────────────────────────────────────

  private get W(): number { return this.app.screen.width; }
  private get H(): number { return this.app.screen.height; }

  // ── Public API ────────────────────────────────────────────────────────────

  setWeather(type: WeatherType, intensity: number, windAngle?: number | null): void {
    const angle = windAngle != null ? windAngle : DEFAULT_WIND_ANGLE[type] ?? 0;
    if (type === this.currentType && intensity === this.currentIntensity && angle === this.currentWindAngle) return;
    this.currentType = type;
    this.currentIntensity = Math.max(0, Math.min(1, intensity));
    this.currentWindAngle = angle;
    this._rebuild();
  }

  destroy(): void {
    this._stopTick();
    for (const tex of this.texCache.values()) tex.destroy();
    this.texCache.clear();
    this.container.destroy({ children: true });
  }

  // ── Textures (cached, lazily created) ─────────────────────────────────────

  private _rainTex(): Texture {
    return this._cached('rain', () => makeCanvasTexture(ctx => {
      const g = ctx.createLinearGradient(0, 0, 0, 14);
      g.addColorStop(0, 'rgba(180,210,255,0)');
      g.addColorStop(1, 'rgba(180,210,255,0.85)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 2, 14);
    }, 2, 14));
  }

  // Soft radial dot — used by snow, dust and ash (color varies).
  private _dotTex(key: string, rgb: string, centerAlpha: number): Texture {
    return this._cached(key, () => makeCanvasTexture(ctx => {
      const g = ctx.createRadialGradient(3, 3, 0, 3, 3, 3);
      g.addColorStop(0, `rgba(${rgb},${centerAlpha})`);
      g.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 6, 6);
    }, 6, 6));
  }

  private _windTex(): Texture {
    return this._cached('wind', () => makeCanvasTexture(ctx => {
      const g = ctx.createLinearGradient(0, 0, 20, 0);
      g.addColorStop(0, 'rgba(210,215,220,0)');
      g.addColorStop(0.5, 'rgba(210,215,220,0.55)');
      g.addColorStop(1, 'rgba(210,215,220,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 20, 2);
    }, 20, 2));
  }

  private _cached(key: string, make: () => Texture): Texture {
    let tex = this.texCache.get(key);
    if (!tex) {
      tex = make();
      this.texCache.set(key, tex);
    }
    return tex;
  }

  // ── Helpers ───────────────────────────────────────────────────────────────

  private _rad(): number {
    return (this.currentWindAngle * Math.PI) / 180;
  }

  // ── Build ─────────────────────────────────────────────────────────────────

  private _rebuild(): void {
    this._stopTick();
    this.container.removeChildren();
    this.particleContainer?.destroy();
    this.particleContainer = null;
    this.particles = [];
    this.dimOverlay = null;
    this.fogOverlay = null;
    this.flashOverlay = null;
    this.boltGraphics = null;
    this.lightningPhase = 'none';
    this.fogPhase = 0;

    if (this.currentType === 'none') return;

    // Dim overlay — first child, attenuates map luminosity
    const dim = DIM[this.currentType];
    if (dim) {
      this.dimOverlay = new Graphics()
        .rect(0, 0, this.W, this.H)
        .fill({ color: dim.color, alpha: dim.maxAlpha * this.currentIntensity });
      this.container.addChild(this.dimOverlay);
    }

    const I = this.currentIntensity;
    const rad = this._rad();

    switch (this.currentType) {
      case 'rain_light':
        this._spawnRain(100 + Math.round(200 * I), 12 + 8 * I, rad, false);
        break;
      case 'rain_heavy':
        this._spawnRain(250 + Math.round(250 * I), 18 + 10 * I, rad, false);
        break;
      case 'storm':
        this._spawnRain(300 + Math.round(300 * I), 20 + 12 * I, rad, true);
        break;
      case 'fog':
        // Fog uses dimOverlay as base; add animated secondary layer
        this.fogOverlay = new Graphics();
        this.container.addChild(this.fogOverlay);
        this._renderFog();
        break;
      case 'wind':
        this._spawnParticles(this._windTex(), Math.round(60 + 100 * I), () => {
          const baseSpeed = 5 + Math.random() * 10 * I;
          return {
            x: Math.random() * this.W,
            y: Math.random() * this.H,
            vx: baseSpeed * Math.sin(rad),
            vy: baseSpeed * Math.cos(rad) + (Math.random() - 0.5) * 0.8,
            alpha: 0.25 + Math.random() * 0.5,
            scaleX: 0.8 + Math.random() * 3 * I,
            scaleY: 1,
            // Rotate streak texture to align with direction
            rotation: rad - Math.PI / 2,
          };
        });
        break;
      case 'snow':
      case 'blizzard': {
        const blizzard = this.currentType === 'blizzard';
        this._spawnParticles(this._dotTex('snow', '255,255,255', 1), Math.round((blizzard ? 280 : 130) * I + 50), () => {
          const sz = blizzard ? 0.4 + Math.random() * 1.5 : 0.6 + Math.random() * 2;
          const baseSpeed = blizzard
            ? (2 + I * 7) * (0.7 + Math.random() * 0.6)
            : (0.7 + Math.random() * 1.5);
          return {
            x: Math.random() * (this.W + 100),
            y: Math.random() * this.H,
            vx: baseSpeed * Math.sin(rad),
            vy: baseSpeed * Math.cos(rad),
            alpha: 0.6 + Math.random() * 0.4,
            scaleX: sz,
            scaleY: sz,
          };
        });
        break;
      }
      case 'sandstorm':
        this._spawnParticles(this._dotTex('dust', '210,160,80', 0.85), Math.round(220 * I + 70), () => {
          const sz = 0.5 + Math.random() * 3 * I;
          const baseSpeed = 6 + Math.random() * 12 * I;
          return {
            x: Math.random() * (this.W + 300),
            y: Math.random() * this.H,
            vx: baseSpeed * Math.sin(rad),
            vy: baseSpeed * Math.cos(rad) + (Math.random() - 0.5) * 2,
            alpha: 0.35 + Math.random() * 0.55,
            scaleX: sz,
            scaleY: sz,
          };
        });
        break;
      case 'ash':
        this._spawnParticles(this._dotTex('ash', '90,85,80', 0.85), Math.round(110 * I + 30), () => {
          const sz = 0.5 + Math.random() * 2;
          const baseSpeed = 0.4 + Math.random() * 1.2;
          return {
            x: Math.random() * this.W,
            y: Math.random() * this.H,
            vx: baseSpeed * Math.sin(rad) + (Math.random() - 0.5) * 0.3,
            vy: baseSpeed * Math.cos(rad),
            alpha: 0.35 + Math.random() * 0.55,
            scaleX: sz,
            scaleY: sz,
          };
        });
        break;
    }

    this._startTick();
  }

  // All particle weather goes through a single ParticleContainer: one draw
  // call, position-only per-frame upload — far cheaper than N Sprites on CPU.
  private _spawnParticles(tex: Texture, count: number, make: () => SpawnSpec): void {
    const pc = new ParticleContainer({
      dynamicProperties: { position: true, rotation: false, uvs: false, color: false },
    });
    for (let i = 0; i < count; i++) {
      const spec = make();
      const p = new Particle({
        texture: tex,
        x: spec.x,
        y: spec.y,
        alpha: spec.alpha,
        scaleX: spec.scaleX ?? 1,
        scaleY: spec.scaleY ?? 1,
        rotation: spec.rotation ?? 0,
      });
      pc.addParticle(p);
      this.particles.push({ p, vx: spec.vx, vy: spec.vy });
    }
    // Static properties (scale/rotation/alpha) are only uploaded on explicit
    // update() — without it particles render with zeroed buffers (invisible).
    pc.update();
    this.particleContainer = pc;
    this.container.addChild(pc);
  }

  private _spawnRain(count: number, speed: number, rad: number, withLightning: boolean): void {
    this._spawnParticles(this._rainTex(), count, () => {
      const totalSpeed = speed * (1 + Math.random() * 0.5);
      const vx = totalSpeed * Math.sin(rad);
      const vy = totalSpeed * Math.cos(rad);
      return {
        x: Math.random() * (this.W + 200) - 100,
        y: Math.random() * this.H,
        vx, vy,
        alpha: 0.5 + Math.random() * 0.45,
        rotation: Math.atan2(vx, vy),
      };
    });

    if (withLightning) {
      this.flashOverlay = new Graphics();
      this.flashOverlay.alpha = 0;
      this.container.addChild(this.flashOverlay);
      this.boltGraphics = new Graphics();
      this.boltGraphics.alpha = 0;
      this.container.addChild(this.boltGraphics);
      this.lightningTimer = 0;
      this.lightningInterval = 8000 + Math.random() * 17000;
    }
  }

  private _renderFog(): void {
    if (!this.fogOverlay) return;
    const pulse = 0.85 + Math.sin(this.fogPhase) * 0.15;
    const alpha = (0.12 + this.currentIntensity * 0.18) * pulse;
    this.fogOverlay.clear()
      .rect(0, 0, this.W, this.H)
      .fill({ color: 0xe8f0f4, alpha });
  }

  // ── Lightning ──────────────────────────────────────────────────────────────

  private _triggerLightning(): void {
    this.lightningPhase = 'active';
    this.lightningPhaseTimer = 0;
    if (!this.flashOverlay || !this.boltGraphics) return;
    this.flashOverlay.clear()
      .rect(0, 0, this.W, this.H)
      .fill({ color: 0xffffff, alpha: 1 });
    this.flashOverlay.alpha = 0.65;
    this._drawBolt();
    this.boltGraphics.alpha = 0.9;
    if (this.onThunder) {
      const delay = 400 + Math.random() * 2600;
      const cb = this.onThunder;
      setTimeout(() => cb(delay), delay);
    }
  }

  private _drawBolt(): void {
    if (!this.boltGraphics) return;
    this.boltGraphics.clear();
    const startX = this.W * 0.15 + Math.random() * this.W * 0.7;
    const endY   = this.H * 0.45 + Math.random() * this.H * 0.45;
    const segs   = 7 + Math.floor(Math.random() * 6);
    const step   = endY / segs;
    let x = startX, y = 0;
    const pts: [number, number][] = [[x, y]];
    for (let i = 0; i < segs; i++) {
      x += (Math.random() - 0.5) * 140;
      y += step;
      pts.push([x, y]);
    }
    this.boltGraphics.moveTo(pts[0]![0], pts[0]![1]);
    for (let i = 1; i < pts.length; i++) {
      this.boltGraphics.lineTo(pts[i]![0], pts[i]![1]);
    }
    this.boltGraphics.stroke({ color: 0xddeeff, width: 2 + Math.random() * 2.5, alpha: 1 });
    if (Math.random() > 0.45) {
      const mid = Math.floor(segs * 0.4 + Math.random() * segs * 0.3);
      const [bx, by] = pts[mid]!;
      this.boltGraphics.moveTo(bx, by);
      for (let i = 0; i < 4; i++) {
        this.boltGraphics.lineTo(bx + (Math.random() - 0.5) * 100, by + (i + 1) * step * 0.55);
      }
      this.boltGraphics.stroke({ color: 0xc8ddff, width: 1.2, alpha: 0.65 });
    }
  }

  // ── Tick ──────────────────────────────────────────────────────────────────

  private _startTick(): void {
    const tick = (ticker: Ticker) => {
      const dt = ticker.deltaMS;

      for (const wp of this.particles) {
        const p = wp.p;
        p.x += wp.vx;
        p.y += wp.vy;
        if (p.y > this.H + 20)  { p.y = -20;   p.x = Math.random() * (this.W + 200) - 100; }
        if (p.y < -30)           { p.y = this.H + 10; }
        if (p.x < -60)           { p.x = this.W + 60;  p.y = Math.random() * this.H; }
        if (p.x > this.W + 60)   { p.x = -60;          p.y = Math.random() * this.H; }
      }

      if (this.fogOverlay) {
        this.fogPhase += dt * 0.0005;
        this._renderFog();
      }

      if (this.flashOverlay && this.boltGraphics) {
        if (this.lightningPhase === 'none') {
          this.lightningTimer += dt;
          if (this.lightningTimer >= this.lightningInterval) {
            this.lightningTimer = 0;
            this.lightningInterval = 8000 + Math.random() * 17000;
            this._triggerLightning();
          }
        } else {
          this.lightningPhaseTimer += dt;
          if (this.lightningPhaseTimer < 80) {
            // peak flash
          } else if (this.lightningPhaseTimer < 200) {
            this.flashOverlay.alpha = 0.65 * (1 - (this.lightningPhaseTimer - 80) / 120);
          } else {
            this.flashOverlay.alpha = 0;
            this.boltGraphics.alpha = Math.max(0, 0.9 * (1 - (this.lightningPhaseTimer - 200) / 180));
            if (this.lightningPhaseTimer > 380) {
              this.boltGraphics.alpha = 0;
              this.lightningPhase = 'none';
            }
          }
        }
      }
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
