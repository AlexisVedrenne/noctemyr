import { Container, Graphics, Text, TextStyle, type Ticker } from 'pixi.js';
import type { TokenConditionDto } from 'src/interfaces/api/map/tokenConditionDto';
import { getMdiChar } from './mdiChar';
import { PAD } from './tokenLayout';

const AURA_OFFSETS: Record<string, number> = { small: 14, medium: 28, large: 48 };
const ANIM_SPEEDS: Record<string, number> = { slow: 0.008, normal: 0.018, fast: 0.04 };

/** Conditions of a token: aura under it, animated ring and icon badges above. */
export class TokenConditions {
  readonly auraGfx = new Graphics();
  readonly ringGfx = new Graphics();
  readonly badgesContainer = new Container();
  /** Drawing of the token, moved by the "shake" animation. */
  private tokenGfx: Graphics;
  private ticker: Ticker;

  // Redraw caches: skip the rebuilds when the inputs are unchanged.
  private auraKey = '';
  private badgesKey = '';
  private ringKey = '';

  private animActive = false;
  private phase = Math.random() * Math.PI * 2;
  private animType = 'none';
  private animSpeed = 0.018;
  private tickFn = () => this.animate();

  constructor(tokenGfx: Graphics, ticker: Ticker) {
    this.tokenGfx = tokenGfx;
    this.ticker = ticker;
  }

  update(conditions: TokenConditionDto[], w: number, h: number): void {
    this.drawAura(conditions, w, h);
    this.drawRing(conditions, w, h);
    this.drawBadges(conditions, w);
    this.updateAnimation(conditions);
  }

  private drawAura(conditions: TokenConditionDto[], w: number, h: number): void {
    const auraCond = conditions.find((c) => c.conditionDefinition?.showAura);
    const adef = auraCond?.conditionDefinition;
    const key = adef ? `${adef.color}|${adef.auraSize}|${w.toFixed(1)}|${h.toFixed(1)}` : '';
    if (key === this.auraKey) return;
    this.auraKey = key;

    this.auraGfx.clear();
    if (!adef) return;
    const def = adef;
    const offset = AURA_OFFSETS[def.auraSize] ?? 28;
    const cx = PAD + w / 2;
    const cy = PAD + h / 2;
    const r = Math.max(w, h) / 2 + offset;
    const color = parseInt(def.color.replace('#', ''), 16);
    for (let i = 5; i >= 1; i--) {
      this.auraGfx.circle(cx, cy, (r * i) / 5).fill({ color, alpha: 0.50 * (i / 5) });
    }
  }

  private drawBadges(conditions: TokenConditionDto[], w: number): void {
    const visible = conditions.filter((c) => c.conditionDefinition).slice(0, 4);
    const key = visible.length
      ? `${visible.map((c) => `${c.conditionDefinition?.iconMdi}:${c.conditionDefinition?.color}`).join(',')}|${w.toFixed(1)}`
      : '';
    if (key === this.badgesKey) return;
    this.badgesKey = key;

    this.badgesContainer.removeChildren().forEach((c) => c.destroy({ children: true }));
    if (!visible.length) return;

    const bs = Math.max(16, Math.min(32, w * 0.32));
    const totalW = visible.length * (bs + 2) - 2;
    const startX = PAD + w / 2 - totalW / 2;

    visible.forEach((cond, i) => {
      const def = cond.conditionDefinition;
      if (!def) return;
      const color = parseInt(def.color.replace('#', ''), 16);
      const bx = startX + i * (bs + 2);
      const by = PAD - bs - 3;

      const bg = new Graphics();
      bg.roundRect(bx, by, bs, bs, 3)
        .fill({ color, alpha: 0.35 })
        .stroke({ color, width: 1.5, alpha: 1 });

      const iconChar = getMdiChar(def.iconMdi);
      const letter = new Text({
        text: iconChar,
        style: new TextStyle({
          fontFamily: '"Material Design Icons"',
          fontSize: bs * 0.7,
          fill: def.color,
        }),
      });
      letter.anchor.set(0.5, 0.5);
      letter.position.set(bx + bs / 2, by + bs / 2);

      this.badgesContainer.addChild(bg);
      this.badgesContainer.addChild(letter);
    });
  }

  private drawRing(conditions: TokenConditionDto[], w: number, h: number): void {
    const animCond = conditions.find((c) => {
      const t = c.conditionDefinition?.animationType;
      return !!t && t !== 'none';
    });
    const adef = animCond?.conditionDefinition;
    const key = adef ? `${adef.color}|${w.toFixed(1)}|${h.toFixed(1)}` : '';
    if (key === this.ringKey) return;
    this.ringKey = key;
    this.ringGfx.clear();
    if (!adef) return;
    const color = parseInt(adef.color.replace('#', ''), 16);
    const cx = PAD + w / 2;
    const cy = PAD + h / 2;
    const rx = w / 2 + 4;
    const ry = h / 2 + 4;
    this.ringGfx.ellipse(cx, cy, rx, ry).stroke({ color, width: 2.5, alpha: 0.9 });
  }

  private updateAnimation(conditions: TokenConditionDto[]): void {
    const animCond = conditions.find((c) => {
      const t = c.conditionDefinition?.animationType;
      return !!t && t !== 'none';
    });
    if (!animCond?.conditionDefinition) {
      if (this.animActive) {
        this.ticker.remove(this.tickFn);
        this.animActive = false;
        // Reset ring and aura state
        this.ringGfx.alpha = 1;
        this.ringGfx.x = 0;
        this.auraGfx.alpha = 1;
        this.auraGfx.scale.set(1);
        this.auraGfx.x = 0;
        this.tokenGfx.x = 0;
      }
      return;
    }
    const def = animCond.conditionDefinition;
    this.animType = def.animationType;
    this.animSpeed = ANIM_SPEEDS[def.animationSpeed] ?? 0.018;
    if (!this.animActive) {
      this.ticker.add(this.tickFn);
      this.animActive = true;
    }
  }

  private animate(): void {
    this.phase += this.animSpeed;
    const v = Math.sin(this.phase);
    switch (this.animType) {
      case 'pulse':
        this.ringGfx.alpha = 0.4 + v * 0.6;
        this.ringGfx.scale.set(1 + v * 0.06);
        this.auraGfx.alpha = 0.5 + v * 0.45;
        this.auraGfx.scale.set(1 + v * 0.07);
        break;
      case 'glow':
        this.ringGfx.alpha = 0.2 + v * 0.8;
        this.auraGfx.alpha = 0.3 + v * 0.5;
        break;
      case 'shake':
        this.tokenGfx.x = v * 3;
        this.ringGfx.x = v * 3;
        this.auraGfx.x = v * 3;
        break;
      case 'flash':
        this.ringGfx.alpha = (this.phase % (Math.PI * 2)) < Math.PI ? 1 : 0;
        this.auraGfx.alpha = (this.phase % (Math.PI * 2)) < Math.PI ? 0.55 : 0;
        break;
      case 'rotate':
        this.ringGfx.rotation += this.animSpeed * 0.5;
        this.auraGfx.rotation += this.animSpeed * 0.5;
        break;
    }
  }

  destroy(): void {
    if (this.animActive) {
      this.ticker.remove(this.tickFn);
      this.animActive = false;
    }
  }
}
