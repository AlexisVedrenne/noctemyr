import { Container, Graphics, Text, TextStyle } from 'pixi.js';

// Screen-space constants (px at any zoom level)
const S_LINE = 3;
const S_DOT = 7;
const S_STEP = 4;
const S_FONT = 14;

function hexToNum(hex: string): number {
  const n = parseInt(hex.replace('#', ''), 16);
  return isNaN(n) ? 0xFFD166 : n;
}

export class RulerLayer {
  private container: Container;
  private gfx: Graphics;
  private distLabel: Text;

  constructor(parent: Container) {
    this.container = new Container();
    this.gfx = new Graphics();
    this.distLabel = new Text({
      text: '',
      style: new TextStyle({
        fontFamily: '"Inter", sans-serif',
        fontSize: S_FONT,
        fontWeight: '700',
        fill: '#FFD166',
        stroke: { color: 0x080814, width: 3 },
      }),
    });
    this.distLabel.anchor.set(0.5, 1);
    this.distLabel.visible = false;
    this.container.addChild(this.gfx);
    this.container.addChild(this.distLabel);
    parent.addChild(this.container);
  }

  setLine(x1: number, y1: number, x2: number, y2: number, gridSize: number, scale: number, colorHex: string): void {
    const s = Math.max(scale, 0.01);
    const color = hexToNum(colorHex);
    const lineW = S_LINE / s;
    const dotR = S_DOT / s;
    const stepR = S_STEP / s;

    const g = this.gfx;
    g.clear();

    g.circle(x1, y1, dotR).fill({ color, alpha: 1 });

    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy);

    if (dist < 1) {
      this.distLabel.visible = false;
      return;
    }

    g.moveTo(x1, y1).lineTo(x2, y2).stroke({ color, width: lineW, alpha: 0.9, cap: 'round' });

    const numSteps = Math.floor(dist / gridSize);
    for (let i = 1; i <= numSteps; i++) {
      const t = (i * gridSize) / dist;
      g.circle(x1 + dx * t, y1 + dy * t, stepR).fill({ color, alpha: 0.9 });
    }

    g.circle(x2, y2, dotR).fill({ color, alpha: 1 });

    const cells = dist / gridSize;
    this.distLabel.text = `${cells.toFixed(1)} c`;
    this.distLabel.style.fill = colorHex;
    this.distLabel.scale.set(1 / s);
    this.distLabel.position.set((x1 + x2) / 2, (y1 + y2) / 2 - (S_FONT + 4) / s);
    this.distLabel.visible = true;
  }

  clear(): void {
    this.gfx.clear();
    this.distLabel.visible = false;
  }

  destroy(): void {
    this.container.destroy({ children: true });
  }
}
