import { Graphics, type Container } from 'pixi.js';
import { rand, type SceneEnv } from './sceneTypes';

interface Strike {
  t: number;
  strokes: number[];
  peak: number;
  bolt: boolean;
}

/** How long a bolt stays visible after its last stroke (ms). */
const BOLT_AFTERGLOW_MS = 550;

/** Colour between `a` and `b` (0xRRGGBB) at `t` 0..1. */
function lerpColor(a: number, b: number, t: number): number {
  const ch = (shift: number) => Math.round(((a >> shift) & 255) + ((((b >> shift) & 255) - ((a >> shift) & 255)) * t));
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/** Lightning of a storm: flash over the screen, branching bolt with glow and return strokes. */
export class Lightning {
  private env: SceneEnv;
  private flashOverlay: Graphics;
  private boltGraphics: Graphics;
  private timer = 0;
  private interval: number;
  private strike: Strike | null = null;

  constructor(env: SceneEnv, parent: Container) {
    this.env = env;
    this.flashOverlay = new Graphics().rect(0, 0, env.W, env.H).fill({ color: 0x9fb4d8 });
    this.flashOverlay.blendMode = 'add';
    this.flashOverlay.alpha = 0;
    parent.addChild(this.flashOverlay);
    this.boltGraphics = new Graphics();
    this.boltGraphics.blendMode = 'add';
    this.boltGraphics.alpha = 0;
    parent.addChild(this.boltGraphics);
    this.interval = 6000 + Math.random() * 14000;
  }

  /** Midpoint displacement: each half is pushed sideways by half the previous push. */
  private boltPath(x1: number, y1: number, x2: number, y2: number, disp: number, out: number[][]): void {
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
    this.boltPath(x1, y1, mx, my, disp / 2, out);
    this.boltPath(mx, my, x2, y2, disp / 2, out);
  }

  /** A bolt with forks, drawn three times (wide faint glow, halo, bright core). */
  private drawBolt(): void {
    const g = this.boltGraphics;
    g.clear();
    const x1 = this.env.W * rand(0.15, 0.85);
    const x2 = x1 + rand(-0.25, 0.25) * this.env.W;
    const y2 = this.env.H * rand(0.5, 0.95);
    const main: number[][] = [];
    this.boltPath(x1, -20, x2, y2, Math.min(this.env.W, this.env.H) * 0.35, main);
    const forks: number[][][] = [];
    const nForks = 1 + Math.floor(Math.random() * 3);
    for (let f = 0; f < nForks; f++) {
      const seg = main[Math.floor(rand(0.2, 0.7) * main.length)]!;
      const [sx, sy] = [seg[2]!, seg[3]!];
      const ang = Math.atan2(y2 + 20, x2 - x1) + rand(-0.9, 0.9);
      const l = Math.hypot(this.env.W, this.env.H) * rand(0.08, 0.2);
      const out: number[][] = [];
      this.boltPath(sx, sy, sx + Math.cos(ang) * l, sy + Math.sin(ang) * l, l * 0.45, out);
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
  private trigger(): void {
    const strokes = [0];
    const n = Math.random() < 0.35 ? 1 : Math.random() < 0.6 ? 2 : 3;
    for (let i = 1; i < n; i++) strokes.push(strokes[i - 1]! + rand(60, 140));
    this.strike = { t: 0, strokes, peak: rand(0.35, 0.55), bolt: true };
    this.drawBolt();
    // A close storm: the clap follows the flash almost at once (a long gap read as a lag).
    const delay = 100 + Math.random() * 400;
    const thunder = this.env.thunder;
    setTimeout(() => thunder(delay), delay);
  }

  step(dt: number, active: boolean): void {
    if (!this.strike) {
      // A weather fading out strikes no more.
      if (!active) return;
      this.timer += dt;
      if (this.timer >= this.interval) {
        this.timer = 0;
        this.interval = 6000 + Math.random() * 14000;
        this.trigger();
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
}
