import { Container, Sprite, Graphics, Text, TextStyle, type Ticker } from 'pixi.js';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import type { TokenConditionDto } from 'src/interfaces/api/map/tokenConditionDto';
import { loadTextureCached } from './PixiTextureCache';
import { mediaUrl } from 'src/utils/mediaUrl';

const PAD = 2;
const AURA_OFFSETS: Record<string, number> = { small: 14, medium: 28, large: 48 };
const ANIM_SPEEDS: Record<string, number> = { slow: 0.008, normal: 0.018, fast: 0.04 };

const _mdiCharCache = new Map<string, string>();
function getMdiChar(iconName: string): string {
  if (_mdiCharCache.has(iconName)) return _mdiCharCache.get(iconName)!;
  const el = document.createElement('i');
  el.className = `mdi ${iconName}`;
  el.style.cssText = 'position:absolute;visibility:hidden;';
  document.body.appendChild(el);
  const raw = getComputedStyle(el, '::before').content;
  document.body.removeChild(el);
  const char = raw.replace(/^['"]+|['"]+$/g, '');
  const result = char && char !== 'none' && char !== '' ? char : (iconName.split('-').pop()?.[0]?.toUpperCase() ?? '?');
  _mdiCharCache.set(iconName, result);
  return result;
}

export class TokenSprite extends Container {
  readonly tokenId: string;

  private auraGfx: Graphics;
  private tokenGfx: Graphics;
  private imageSprite: Sprite | null = null;
  private loadedUrl = '';
  private selectionGfx: Graphics;
  private ringGfx: Graphics;
  private badgesContainer: Container;
  private nameText: Text;
  private fallbackText: Text;

  // Redraw caches — skip expensive Graphics/Text rebuilds when inputs unchanged
  private fallbackKey = '';
  private nameKey = '';
  private auraKey = '';
  private badgesKey = '';
  private ringKey = '';

  private animActive = false;
  private phase = Math.random() * Math.PI * 2;
  private animType = 'none';
  private animSpeed = 0.018;
  private animColor = 0xffffff;
  private ticker: Ticker;
  private tickFn: () => void;

  private _positioned = false;

  private fadeActive = false;
  private fadeFromSprite: Sprite | null = null;
  private fadeToSprite: Sprite | null = null;
  private fadeTargetOpacity = 1;
  private fadeElapsed = 0;
  private readonly fadeDuration = 280;
  private fadeTickFn: () => void;

  private tweenActive = false;
  private tweenStartX = 0;
  private tweenStartY = 0;
  private tweenTargetX = 0;
  private tweenTargetY = 0;
  private tweenElapsed = 0;
  private tweenDuration = 220;
  private tweenTickFn: () => void;

  private _speakingNode: Container | null = null;
  private _ripples: Container[] = [];
  private _rippleGfx: Graphics[] = [];
  private _ripplePhases = [0, 1 / 3, 2 / 3];
  private speakingActive = false;
  private speakingColor = 0x4ade80;
  /** Voice level 1 soft … 3 loud: the ring pulses faster and further when louder. */
  private speakingLevel = 2;
  private speakingStill = false;
  private speakingKey = '';
  private speakingTickFn: () => void;
  private _pxW = 0;
  private _pxH = 0;

  constructor(tokenId: string, ticker: Ticker) {
    super();
    this.tokenId = tokenId;
    this.ticker = ticker;
    this.fadeTickFn = () => this.stepFade();
    this.tweenTickFn = () => this.stepTween();
    this.speakingTickFn = () => this.animateSpeaking();

    this.auraGfx = new Graphics();
    this.tokenGfx = new Graphics();
    this.selectionGfx = new Graphics();
    this.ringGfx = new Graphics();
    this.badgesContainer = new Container();
    this.nameText = new Text({
      text: '',
      style: new TextStyle({
        fontFamily: 'sans-serif',
        fontSize: 50,
        fill: '#ffffff',
        fontWeight: '700',
        stroke: { color: 0x000000, width: 3 },
      }),
    });
    this.nameText.anchor.set(0.5, 0);

    this.fallbackText = new Text({
      text: '',
      style: new TextStyle({
        fontFamily: 'sans-serif',
        fontSize: 50,
        fill: '#ffffff',
        fontWeight: '700',
      }),
    });
    this.fallbackText.anchor.set(0.5, 0.5);
    this.fallbackText.visible = false;
    this.tokenGfx.addChild(this.fallbackText);

    this.addChild(this.auraGfx);
    this.addChild(this.tokenGfx);
    this.addChild(this.selectionGfx);
    this.addChild(this.ringGfx);
    this.addChild(this.badgesContainer);
    this.addChild(this.nameText);

    this.tickFn = () => this.animate();
  }

  update(
    token: TokenDto,
    gridSize: number,
    selected: boolean,
    displayName: string,
  ): void {
    const newX = token.positionX;
    const newY = token.positionY;
    if (!this._positioned) {
      this.position.set(newX, newY);
      this.tweenTargetX = newX;
      this.tweenTargetY = newY;
      this._positioned = true;
    } else if (Math.abs(newX - this.tweenTargetX) > 1 || Math.abs(newY - this.tweenTargetY) > 1) {
      this.animateTo(newX, newY);
    }
    this.rotation = ((token.rotation ?? 0) * Math.PI) / 180;

    const wCells = token.character.tokenWidthCells ?? 1;
    const hCells = token.character.tokenHeightCells ?? 1;
    const ratio = token.character.tokenScaleRatio ?? 1;
    const opacity = token.character.tokenOpacity ?? 1;

    const pxW = gridSize * wCells * ratio - PAD * 2;
    const pxH = gridSize * hCells * ratio - PAD * 2;
    const cellW = gridSize * wCells;
    const cellH = gridSize * hCells;

    const url = token.character.tokenMediaFileId
      ? mediaUrl(token.character.tokenMediaFileId)
      : token.character.mediaFileId
        ? mediaUrl(token.character.mediaFileId)
        : null;

    this.drawFallback(pxW, pxH, token.character.name, opacity, !url || url !== this.loadedUrl);
    if (url && url !== this.loadedUrl) {
      void this.loadImage(url, pxW, pxH, opacity);
    } else if (this.imageSprite) {
      this.imageSprite.width = pxW;
      this.imageSprite.height = pxH;
      this.imageSprite.alpha = opacity;
    }

    this.drawSelection(cellW, cellH, selected);
    this.updateName(displayName, pxW, pxH);

    this._pxW = pxW;
    this._pxH = pxH;

    const conditions = token.conditions ?? [];
    this.drawAura(conditions, pxW, pxH);
    this.drawRing(conditions, pxW, pxH);
    this.drawBadges(conditions, pxW);
    this.updateAnimation(conditions);
    if (this.speakingActive) this.drawSpeakingRing(pxW, pxH);
  }

  private drawFallback(w: number, h: number, name: string, opacity: number, show: boolean): void {
    const key = show ? `${w.toFixed(1)}|${h.toFixed(1)}|${name}|${opacity}` : '';
    if (key === this.fallbackKey) return;
    this.fallbackKey = key;

    this.tokenGfx.clear();
    this.fallbackText.visible = show;
    if (!show) return;
    this.tokenGfx
      .roundRect(PAD, PAD, w, h, 4)
      .fill({ color: 0x334155, alpha: opacity });
    this.tokenGfx
      .roundRect(PAD, PAD, w, h, 4)
      .stroke({ color: 0xffffff, width: 1.5, alpha: opacity * 0.5 });

    this.fallbackText.text = (name?.trim()?.[0] ?? 'T').toUpperCase();
    this.fallbackText.style.fontSize = Math.max(25, Math.min(50, w * 0.45));
    this.fallbackText.position.set(PAD + w / 2, PAD + h / 2);
  }

  private async loadImage(url: string, w: number, h: number, opacity: number): Promise<void> {
    this.loadedUrl = url;
    try {
      const texture = await loadTextureCached(url);
      if (this.loadedUrl !== url || this.destroyed) return;

      const newSprite = new Sprite();
      newSprite.texture = texture;
      newSprite.position.set(PAD, PAD);
      newSprite.width = w;
      newSprite.height = h;

      if (this.imageSprite) {
        // Cross-fade: old sprite fades out, new sprite fades in
        newSprite.alpha = 0;
        this.addChildAt(newSprite, this.getChildIndex(this.imageSprite) + 1);
        if (this.fadeActive) {
          // Abort previous fade — remove dangling sprites
          this.ticker.remove(this.fadeTickFn);
          if (this.fadeToSprite && !this.fadeToSprite.destroyed) this.fadeToSprite.destroy();
          if (this.fadeFromSprite && !this.fadeFromSprite.destroyed) this.fadeFromSprite.destroy();
          this.fadeActive = false;
        }
        this.fadeFromSprite = this.imageSprite;
        this.fadeToSprite = newSprite;
        this.fadeTargetOpacity = opacity;
        this.fadeElapsed = 0;
        this.imageSprite = newSprite;
        this.fadeActive = true;
        this.ticker.add(this.fadeTickFn);
      } else {
        // First load — fade in from 0
        newSprite.alpha = 0;
        this.addChildAt(newSprite, this.getChildIndex(this.tokenGfx) + 1);
        this.imageSprite = newSprite;
        this.fadeFromSprite = null;
        this.fadeToSprite = newSprite;
        this.fadeTargetOpacity = opacity;
        this.fadeElapsed = 0;
        if (!this.fadeActive) {
          this.fadeActive = true;
          this.ticker.add(this.fadeTickFn);
        }
      }
      this.tokenGfx.clear();
      this.fallbackText.visible = false;
      this.fallbackKey = '';
    } catch {
      this.loadedUrl = '';
    }
  }

  private stepFade(): void {
    this.fadeElapsed += this.ticker.deltaMS;
    const t = Math.min(this.fadeElapsed / this.fadeDuration, 1);
    const eased = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t; // ease-in-out quad
    if (this.fadeToSprite && !this.fadeToSprite.destroyed) {
      this.fadeToSprite.alpha = eased * this.fadeTargetOpacity;
    }
    if (this.fadeFromSprite && !this.fadeFromSprite.destroyed) {
      this.fadeFromSprite.alpha = (1 - eased) * this.fadeTargetOpacity;
    }
    if (t >= 1) {
      this.ticker.remove(this.fadeTickFn);
      this.fadeActive = false;
      if (this.fadeFromSprite && !this.fadeFromSprite.destroyed) {
        this.fadeFromSprite.destroy();
      }
      this.fadeFromSprite = null;
      this.fadeToSprite = null;
    }
  }

  private drawSelection(cellW: number, cellH: number, selected: boolean): void {
    this.selectionGfx.clear();
    if (selected) {
      this.selectionGfx
        .rect(0, 0, cellW, cellH)
        .stroke({ color: 0x8b5cf6, width: 3, alpha: 1 });
    }
  }

  private updateName(displayName: string, w: number, h: number): void {
    const key = `${displayName}|${w.toFixed(1)}|${h.toFixed(1)}`;
    if (key === this.nameKey) return;
    this.nameKey = key;
    this.nameText.text = displayName;
    if (displayName) {
      const fs = Math.max(20, Math.min(50, w * 0.25));
      this.nameText.style.fontSize = fs;
      // Long names are cut so neighbouring tokens' names do not overlap; the token number
      // ("Gobelin 2" -> "Gobe… 2") is always kept, it is what tells the tokens apart.
      const maxWidth = Math.max(w * 1.3, fs * 3.5);
      const suffix = / \d+$/.exec(displayName)?.[0] ?? '';
      let base = displayName.slice(0, displayName.length - suffix.length);
      while (this.nameText.width > maxWidth && base.length > 1) {
        base = base.slice(0, -1);
        this.nameText.text = base.trimEnd() + '…' + suffix;
      }
      this.nameText.position.set(PAD + w / 2, PAD + h + 2);
      this.nameText.visible = true;
    } else {
      this.nameText.visible = false;
    }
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
    this.animColor = parseInt(def.color.replace('#', ''), 16);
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

  setSpeakingLayer(layer: Container | null): void {
    if (this._speakingNode) {
      this._speakingNode.destroy({ children: true });
      this._speakingNode = null;
      this._ripples = [];
      this._rippleGfx = [];
    }
    if (!layer) return;
    this._speakingNode = new Container();
    layer.addChild(this._speakingNode);
    this._speakingNode.position.set(this.position.x, this.position.y);
    for (let i = 0; i < 3; i++) {
      const c = new Container();
      const g = new Graphics();
      g.blendMode = 'add';
      c.addChild(g);
      this._speakingNode.addChild(c);
      this._ripples.push(c);
      this._rippleGfx.push(g);
    }
  }

  /** `still` = reduced motion: one quiet ring, no ripples. */
  setSpeaking(speaking: boolean, color: string, level = 2, still = false): void {
    if (speaking) {
      const c = parseInt(color.replace('#', ''), 16);
      if (c !== this.speakingColor) { this.speakingColor = c; this.speakingKey = ''; }
      this.speakingLevel = Math.min(3, Math.max(1, level));
      this.speakingStill = still;
      this.drawSpeakingRing(this._pxW, this._pxH);
      this._ripples.forEach((r, i) => {
        r.visible = !still || i === 0;
        if (still) { r.scale.set(1); r.alpha = 0.75; }
      });
      if (!this.speakingActive) {
        this.speakingActive = true;
        this.ticker.add(this.speakingTickFn);
      }
    } else {
      if (this.speakingActive) {
        this.ticker.remove(this.speakingTickFn);
        this.speakingActive = false;
      }
      for (const r of this._ripples) r.visible = false;
      this.speakingKey = '';
    }
  }

  private drawSpeakingRing(w: number, h: number): void {
    if (!this._speakingNode || this._ripples.length === 0) return;
    const key = `${w.toFixed(1)}|${h.toFixed(1)}|${this.speakingColor}`;
    if (key === this.speakingKey) return;
    this.speakingKey = key;
    if (w <= 0 || h <= 0) return;
    const cx = PAD + w / 2;
    const cy = PAD + h / 2;
    // Close around the token: a soft halo and a thin bright line (fine, like the pings and cursors).
    const rx = w / 2 + 6;
    const ry = h / 2 + 6;
    for (let i = 0; i < this._ripples.length; i++) {
      this._ripples[i]!.position.set(cx, cy);
      const g = this._rippleGfx[i]!;
      g.clear();
      g.ellipse(0, 0, rx, ry).stroke({ color: this.speakingColor, width: 8, alpha: 0.22 });
      g.ellipse(0, 0, rx, ry).stroke({ color: this.speakingColor, width: 2.5, alpha: 0.95 });
    }
  }

  /** Ripples timed in seconds (same pace at 60 or 144 Hz), faster, wider and brighter when louder. */
  private animateSpeaking(): void {
    if (!this._speakingNode) return;
    this._speakingNode.position.set(this.position.x, this.position.y);
    if (this.speakingStill) return;
    const lvl = this.speakingLevel;
    const period = lvl === 3 ? 0.85 : lvl === 2 ? 1.25 : 1.8; // seconds per ripple
    const reach = lvl === 3 ? 0.6 : lvl === 2 ? 0.42 : 0.28; // extra scale at the end
    const bright = lvl === 3 ? 1 : lvl === 2 ? 0.8 : 0.55;
    const step = Math.min(100, this.ticker.deltaMS) / 1000 / period;
    for (let i = 0; i < this._ripples.length; i++) {
      this._ripplePhases[i] = (this._ripplePhases[i]! + step) % 1;
      const t = this._ripplePhases[i]!;
      this._ripples[i]!.scale.set(1 + t * reach);
      this._ripples[i]!.alpha = bright * (1 - t) * (1 - t * 0.3);
    }
  }

  private animateTo(targetX: number, targetY: number): void {
    this.tweenStartX = this.position.x;
    this.tweenStartY = this.position.y;
    this.tweenTargetX = targetX;
    this.tweenTargetY = targetY;
    this.tweenElapsed = 0;
    const dx = targetX - this.tweenStartX;
    const dy = targetY - this.tweenStartY;
    const dist = Math.sqrt(dx * dx + dy * dy);
    // 2ms per px, clamped: short moves ~200ms, long moves ≤500ms
    this.tweenDuration = Math.max(150, Math.min(500, dist * 2));
    if (!this.tweenActive) {
      this.ticker.add(this.tweenTickFn);
      this.tweenActive = true;
    }
  }

  private stepTween(): void {
    this.tweenElapsed += this.ticker.deltaMS;
    const t = Math.min(this.tweenElapsed / this.tweenDuration, 1);
    const eased = 1 - (1 - t) * (1 - t);
    this.position.x = this.tweenStartX + (this.tweenTargetX - this.tweenStartX) * eased;
    this.position.y = this.tweenStartY + (this.tweenTargetY - this.tweenStartY) * eased;
    if (t >= 1) {
      this.ticker.remove(this.tweenTickFn);
      this.tweenActive = false;
    }
  }

  override destroy(options?: Parameters<Container['destroy']>[0]): void {
    if (this.fadeActive) {
      this.ticker.remove(this.fadeTickFn);
      this.fadeActive = false;
    }
    if (this.tweenActive) {
      this.ticker.remove(this.tweenTickFn);
      this.tweenActive = false;
    }
    if (this.animActive) {
      this.ticker.remove(this.tickFn);
      this.animActive = false;
    }
    if (this.speakingActive) {
      this.ticker.remove(this.speakingTickFn);
      this.speakingActive = false;
    }
    this._speakingNode?.destroy({ children: true });
    this._speakingNode = null;
    super.destroy(options);
  }
}
