import { Container, Graphics, Particle, ParticleContainer, Rectangle, TilingSprite, type Texture } from 'pixi.js';
import { Lightning } from './Lightning';
import { Ripples } from './Ripples';
import type { Mover, MoverSet, SceneEnv, Sheet, Spawn } from './sceneTypes';
import { buildWeather } from './weatherRecipes';
import { canvasTexture } from './weatherTextures';
import { DIM, type WeatherType } from './weatherTypes';

/**
 * One weather (type, intensity, wind) with its own container: particles in depth layers (size,
 * alpha and speed grow with nearness), gusts that make the wind rise and fall, tiling sheets of
 * fractal noise for fog, dust and whiteout, rain curtains and ground ripples, branching
 * lightning with glow and return strokes. Drawn from textures made once by the layer.
 */
export class WeatherScene {
  /** What stays under a roof: dim veil (except fog's). */
  readonly air = new Container();
  /** What falls, flies or drifts (rain, snow, dust, leaves, ash and its smoke, fog): masked under the roofs. */
  readonly fall = new Container();
  /** Above everything: lightning flash and bolt (light comes in through the windows). */
  readonly top = new Container();

  private env: SceneEnv;

  private sets: MoverSet[] = [];
  private sheets: Sheet[] = [];
  private ripples: Ripples | null = null;
  private bolts: Lightning | null = null;
  private gustSets: Container[] = [];

  private currentType: WeatherType = 'none';
  private currentIntensity = 0.5;
  private currentWindAngle = 0;

  private time = Math.random() * 60000;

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

  /** Texture shared by the weathers, made on first use. */
  tex(key: string, make: () => Texture): Texture {
    return this.env.tex(key, make);
  }

  get intensity(): number { return this.currentIntensity; }
  /** Wind direction in radians (0 = down the screen). */
  private get rad(): number { return (this.currentWindAngle * Math.PI) / 180; }
  /** Unit vector of the wind on screen. */
  get dir(): [number, number] { return [Math.sin(this.rad), Math.cos(this.rad)]; }
  /** Particle / sheet rotation that turns a downward texture along the wind. */
  get along(): number { return -this.rad; }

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
    this.ripples = null;
    this.bolts = null;
    this.gustSets = [];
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

    buildWeather(this, this.currentType);
  }

  /**
   * Particles sharing one texture, spread over the screen in depth (z random, more far than
   * near). Returns the container (its alpha can follow the gusts).
   */
  particles(tex: Texture, count: number, gusty: number, spins: boolean, flickers: boolean, make: (z: number) => Spawn): ParticleContainer {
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

  /** The alpha of these particles follows the gusts. */
  followGusts(pc: Container): void {
    this.gustSets.push(pc);
  }

  lightning(): void {
    this.bolts = new Lightning(this.env, this.top);
  }

  /** Rain: streaks in depth (near = longer, brighter, faster) plus ripples on the ground. */
  rain(count: number, speed: number, gusty: number, ripples: number): void {
    const [dx, dy] = this.dir;
    const tex = this.tex('rain', () => canvasTexture(2, 24, (ctx) => {
      const g = ctx.createLinearGradient(0, 0, 0, 24);
      g.addColorStop(0, 'rgba(180,210,255,0)');
      g.addColorStop(1, 'rgba(200,222,255,0.9)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 2, 24);
    }));
    this.particles(tex, count, gusty, false, false, (z) => {
      const s = speed * (0.55 + 0.65 * z);
      return { vx: dx * s, vy: dy * s, alpha: 0.2 + 0.65 * z, scaleX: 0.6 + 0.6 * z, scaleY: 0.5 + 1 * z, rotation: this.along };
    });
    if (ripples > 0) this.ripples = new Ripples(this.env, ripples, this.fall);
  }

  /**
   * A tiling sheet bigger than the screen's diagonal, turned along the wind (unless `still`),
   * scrolled in its own frame: rain curtains, dust bands, whiteout, fog banks.
   */
  sheet(tex: Texture, tint: number, alpha: number, sx: number, sy: number, gustAlpha: number, scale: { x: number; y: number }, breathe = 0, still = false, inAir = false): void {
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

    this.ripples?.step(dt);
    this.bolts?.step(dt, active);
  }
}
