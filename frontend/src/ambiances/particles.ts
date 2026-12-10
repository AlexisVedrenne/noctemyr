/**
 * Light particles drawn on a canvas over a scene (embers, stars, motes drawn to
 * a rift, fireflies, dust). Performance rules (direction-le-seuil.md § 4): one
 * glow sprite drawn once then copied (never shadowBlur per particle), canvas at
 * 1:1 pixels, a few dozen particles, paused when the caller says so.
 */
import type { ParticleKind } from './scenes';

const COLOR: Record<ParticleKind, string> = {
  embers: 'rgba(255,140,40,1)',
  stars: 'rgba(225,240,255,1)',
  motes: 'rgba(232,180,255,1)',
  fireflies: 'rgba(214,255,120,1)',
  dust: 'rgba(222,204,170,1)',
};

const COUNT: Record<ParticleKind, number> = { embers: 70, stars: 120, motes: 80, fireflies: 36, dust: 70 };

interface P {
  x: number; y: number; vx: number; vy: number; r: number;
  t: number; s: number; life: number; max: number; spray: boolean;
}

const sprites = new Map<string, HTMLCanvasElement>();

/** Soft glow drawn once per colour. */
function sprite(color: string): HTMLCanvasElement {
  const cached = sprites.get(color);
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, '#FFFFFF');
  grad.addColorStop(0.18, color);
  grad.addColorStop(0.45, color.replace('1)', '.35)'));
  grad.addColorStop(1, color.replace('1)', '0)'));
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  sprites.set(color, c);
  return c;
}

export class Particles {
  private ctx: CanvasRenderingContext2D;
  private p: P[] = [];
  private w = 0;
  private h = 0;
  private frame = 0;
  private running = false;

  constructor(private canvas: HTMLCanvasElement, private kind: ParticleKind) {
    this.ctx = canvas.getContext('2d')!;
    this.resize();
    for (let i = 0; i < COUNT[kind]; i++) this.p.push(this.spawn(true));
  }

  /**
   * Follows the canvas size. A scene measured while still hidden (a dialog opening)
   * is 0 × 0: its particles are placed again once it has a size. Layout size
   * (clientWidth), not getBoundingClientRect: a dialog opens with a scale
   * transform that makes the box look empty for a moment.
   */
  resize(): void {
    const wasEmpty = this.w < 1 || this.h < 1;
    this.w = this.canvas.clientWidth;
    this.h = this.canvas.clientHeight;
    this.canvas.width = Math.max(1, Math.round(this.w));
    this.canvas.height = Math.max(1, Math.round(this.h));
    if (wasEmpty && this.w >= 1 && this.h >= 1) this.p = this.p.map(() => this.spawn(true));
  }

  /** Animates (true) or freezes (false): off screen, hidden tab, reduced motion. */
  setRunning(on: boolean): void {
    if (on === this.running) return;
    this.running = on;
    if (on) this.frame = requestAnimationFrame(this.loop);
    else cancelAnimationFrame(this.frame);
  }

  /** One still frame (reduced motion). */
  drawOnce(): void {
    this.draw();
  }

  destroy(): void {
    this.setRunning(false);
  }

  private loop = (): void => {
    if (!this.running) return;
    this.step();
    this.draw();
    this.frame = requestAnimationFrame(this.loop);
  };

  private spawn(init: boolean): P {
    const { w, h } = this, R = Math.random;
    const base: P = { x: R() * w, y: R() * h, vx: 0, vy: 0, r: 1, t: R() * Math.PI * 2, s: 0.02, life: 0, max: 400, spray: false };
    switch (this.kind) {
      case 'embers':
        return { ...base, x: w * (0.35 + R() * 0.7), y: init ? R() * h : h + 10, vx: (R() - 0.5) * 0.4, vy: -(0.4 + R() * 1.2), r: 0.8 + R() * 2.2, max: 200 + R() * 300 };
      case 'stars':
        return { ...base, y: R() * h * 0.6, r: 0.4 + R() * 1.4, s: 0.01 + R() * 0.03, spray: R() < 0.25 };
      case 'motes':
        return { ...base, y: init ? R() * h : h + 10, s: 0.3 + R() * 0.8, r: 0.6 + R() * 1.8, max: 400 + R() * 400 };
      case 'fireflies':
        return { ...base, x: w * (0.3 + R() * 0.7), y: h * (0.4 + R() * 0.5), r: 1.2 + R() * 1.6 };
      case 'dust':
        return { ...base, vx: (R() - 0.5) * 0.25, vy: 0.04 + R() * 0.12, r: 0.5 + R() * 1.3, s: 0.004 + R() * 0.01 };
    }
  }

  private step(): void {
    const { w, h } = this;
    this.p.forEach((q, i) => {
      switch (this.kind) {
        case 'embers':
          q.x += q.vx + Math.sin((q.life + i) * 0.05) * 0.3; q.y += q.vy; q.life++;
          if (q.y < -10 || q.life > q.max) this.p[i] = this.spawn(false);
          break;
        case 'stars':
          q.t += q.s;
          if (q.spray) { q.x -= 0.15; if (q.x < 0) q.x = w; }
          break;
        case 'motes': {
          const cx = w * 0.75, cy = h * 0.37, dx = cx - q.x, dy = cy - q.y, d = Math.hypot(dx, dy) || 1;
          q.t += 0.02;
          q.x += (dx / d) * q.s * 0.6 + Math.cos(q.t) * 0.4;
          q.y += (dy / d) * q.s * 0.6 + Math.sin(q.t) * 0.4;
          q.life++;
          if (d < 30 || q.life > q.max) this.p[i] = this.spawn(false);
          break;
        }
        case 'fireflies':
          q.t += 0.02;
          q.vx = (q.vx + (Math.random() - 0.5) * 0.08) * 0.96;
          q.vy = (q.vy + (Math.random() - 0.5) * 0.08) * 0.96;
          q.x += q.vx; q.y += q.vy;
          if (q.x < w * 0.2 || q.x > w || q.y < h * 0.3 || q.y > h) { q.vx *= -1; q.vy *= -1; }
          break;
        case 'dust':
          q.t += q.s;
          q.x += q.vx + Math.sin(q.t * 3) * 0.15; q.y += q.vy;
          if (q.y > h + 5) { q.y = -5; q.x = Math.random() * w; }
          if (q.x < -5) q.x = w + 5; else if (q.x > w + 5) q.x = -5;
          break;
      }
    });
  }

  private draw(): void {
    const x = this.ctx;
    x.clearRect(0, 0, this.w, this.h);
    x.globalCompositeOperation = 'lighter';
    const img = sprite(COLOR[this.kind]);
    for (const q of this.p) {
      let a: number;
      switch (this.kind) {
        case 'embers': a = Math.max(0, 1 - q.life / q.max) * (0.6 + Math.random() * 0.4); break;
        case 'stars': a = (0.35 + Math.sin(q.t) * 0.35 + 0.3) * (q.spray ? 0.7 : 1); break;
        case 'motes': a = Math.min(1, q.life / 60) * 0.8; break;
        case 'fireflies': a = Math.max(0, Math.sin(q.t * 2)); break;
        case 'dust': a = 0.25 + Math.sin(q.t * 5) * 0.15; break;
      }
      if (a <= 0.02) continue;
      const s = q.r * 8;
      x.globalAlpha = Math.min(1, a);
      x.drawImage(img, q.x - s / 2, q.y - s / 2, s, s);
    }
    x.globalAlpha = 1;
  }
}
