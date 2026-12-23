import { Particle, ParticleContainer, Rectangle, type Container } from 'pixi.js';
import { rand, type SceneEnv } from './sceneTypes';
import { canvasTexture } from './weatherTextures';

/** A ripple where a raindrop hits the ground (seen from above): grows and fades, then moves. */
interface Ripple {
  p: Particle;
  t: number;
  delay: number;
  dur: number;
  size: number;
}

/** Rings where the rain hits the ground. */
export class Ripples {
  private env: SceneEnv;
  private ripples: Ripple[] = [];

  constructor(env: SceneEnv, count: number, parent: Container) {
    this.env = env;
    const tex = env.tex('ripple', () => canvasTexture(32, 32, (ctx) => {
      ctx.strokeStyle = 'rgba(210,228,255,0.9)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(16, 16, 13, 0, Math.PI * 2);
      ctx.stroke();
    }));
    const pc = new ParticleContainer({
      texture: tex,
      boundsArea: new Rectangle(0, 0, env.W, env.H),
      dynamicProperties: { position: true, vertex: true, color: true, rotation: false, uvs: false },
    });
    for (let i = 0; i < count; i++) {
      const p = new Particle({ texture: tex, x: Math.random() * env.W, y: Math.random() * env.H, alpha: 0, anchorX: 0.5, anchorY: 0.5, scaleX: 0.1, scaleY: 0.1 });
      pc.particleChildren.push(p);
      this.ripples.push({ p, t: 0, delay: Math.random() * 900, dur: rand(320, 520), size: rand(0.35, 0.8) });
    }
    pc.update();
    parent.addChild(pc);
  }

  step(dt: number): void {
    for (const r of this.ripples) {
      r.t += dt;
      const p = r.p;
      if (r.t < r.delay) { p.alpha = 0; continue; }
      const u = (r.t - r.delay) / r.dur;
      if (u >= 1) {
        r.t = 0;
        r.delay = Math.random() * 700;
        p.x = Math.random() * this.env.W;
        p.y = Math.random() * this.env.H;
        p.alpha = 0;
        continue;
      }
      const s = r.size * (0.15 + 0.85 * u);
      p.scaleX = s;
      p.scaleY = s;
      p.alpha = 0.7 * Math.pow(1 - u, 1.5);
    }
  }
}
