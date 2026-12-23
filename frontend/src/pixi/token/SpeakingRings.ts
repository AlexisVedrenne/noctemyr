import { Container, Graphics, type Ticker } from 'pixi.js';
import { PAD } from './tokenLayout';

/** Rings around a token whose player speaks, on their own layer (above the night). */
export class SpeakingRings {
  private host: Container;
  private ticker: Ticker;
  private node: Container | null = null;
  private ripples: Container[] = [];
  private rippleGfx: Graphics[] = [];
  private ripplePhases = [0, 1 / 3, 2 / 3];
  private active = false;
  private color = 0x4ade80;
  /** Voice level 1 soft … 3 loud: the ring pulses faster and further when louder. */
  private level = 2;
  private still = false;
  private key = '';
  private tickFn = () => this.animate();
  private pxW = 0;
  private pxH = 0;

  /** `host` = the token: the rings follow its position. */
  constructor(host: Container, ticker: Ticker) {
    this.host = host;
    this.ticker = ticker;
  }

  /** Size of the token changed. */
  resize(w: number, h: number): void {
    this.pxW = w;
    this.pxH = h;
    if (this.active) this.draw(w, h);
  }

  setLayer(layer: Container | null): void {
    if (this.node) {
      this.node.destroy({ children: true });
      this.node = null;
      this.ripples = [];
      this.rippleGfx = [];
    }
    if (!layer) return;
    this.node = new Container();
    layer.addChild(this.node);
    this.node.position.set(this.host.position.x, this.host.position.y);
    for (let i = 0; i < 3; i++) {
      const c = new Container();
      const g = new Graphics();
      g.blendMode = 'add';
      c.addChild(g);
      this.node.addChild(c);
      this.ripples.push(c);
      this.rippleGfx.push(g);
    }
  }

  /** `still` = reduced motion: one quiet ring, no ripples. */
  set(speaking: boolean, color: string, level = 2, still = false): void {
    if (speaking) {
      const c = parseInt(color.replace('#', ''), 16);
      if (c !== this.color) { this.color = c; this.key = ''; }
      this.level = Math.min(3, Math.max(1, level));
      this.still = still;
      this.draw(this.pxW, this.pxH);
      this.ripples.forEach((r, i) => {
        r.visible = !still || i === 0;
        if (still) { r.scale.set(1); r.alpha = 0.75; }
      });
      if (!this.active) {
        this.active = true;
        this.ticker.add(this.tickFn);
      }
    } else {
      if (this.active) {
        this.ticker.remove(this.tickFn);
        this.active = false;
      }
      for (const r of this.ripples) r.visible = false;
      this.key = '';
    }
  }

  private draw(w: number, h: number): void {
    if (!this.node || this.ripples.length === 0) return;
    const key = `${w.toFixed(1)}|${h.toFixed(1)}|${this.color}`;
    if (key === this.key) return;
    this.key = key;
    if (w <= 0 || h <= 0) return;
    const cx = PAD + w / 2;
    const cy = PAD + h / 2;
    // Close around the token: a soft halo and a thin bright line (fine, like the pings and cursors).
    const rx = w / 2 + 6;
    const ry = h / 2 + 6;
    for (let i = 0; i < this.ripples.length; i++) {
      this.ripples[i]!.position.set(cx, cy);
      const g = this.rippleGfx[i]!;
      g.clear();
      g.ellipse(0, 0, rx, ry).stroke({ color: this.color, width: 8, alpha: 0.22 });
      g.ellipse(0, 0, rx, ry).stroke({ color: this.color, width: 2.5, alpha: 0.95 });
    }
  }

  /** Ripples timed in seconds (same pace at 60 or 144 Hz), faster, wider and brighter when louder. */
  private animate(): void {
    if (!this.node) return;
    this.node.position.set(this.host.position.x, this.host.position.y);
    if (this.still) return;
    const lvl = this.level;
    const period = lvl === 3 ? 0.85 : lvl === 2 ? 1.25 : 1.8; // seconds per ripple
    const reach = lvl === 3 ? 0.6 : lvl === 2 ? 0.42 : 0.28; // extra scale at the end
    const bright = lvl === 3 ? 1 : lvl === 2 ? 0.8 : 0.55;
    const step = Math.min(100, this.ticker.deltaMS) / 1000 / period;
    for (let i = 0; i < this.ripples.length; i++) {
      this.ripplePhases[i] = (this.ripplePhases[i]! + step) % 1;
      const t = this.ripplePhases[i]!;
      this.ripples[i]!.scale.set(1 + t * reach);
      this.ripples[i]!.alpha = bright * (1 - t) * (1 - t * 0.3);
    }
  }

  destroy(): void {
    if (this.active) {
      this.ticker.remove(this.tickFn);
      this.active = false;
    }
    this.node?.destroy({ children: true });
    this.node = null;
  }
}
