import { Container, Graphics, Text, TextStyle, type Ticker } from 'pixi.js';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import { mediaUrl } from 'src/utils/mediaUrl';
import { SpeakingRings } from './token/SpeakingRings';
import { TokenConditions } from './token/TokenConditions';
import { TokenImage } from './token/TokenImage';
import { PAD } from './token/tokenLayout';

/** A token of the map: image or initial, name, selection, moves; conditions and voice in `token/`. */
export class TokenSprite extends Container {
  readonly tokenId: string;

  private tokenGfx: Graphics;
  private selectionGfx: Graphics;
  private nameText: Text;
  private fallbackText: Text;

  // Redraw caches — skip expensive Graphics/Text rebuilds when inputs unchanged
  private fallbackKey = '';
  private nameKey = '';

  private ticker: Ticker;
  private image: TokenImage;
  private conditions: TokenConditions;
  private speaking: SpeakingRings;

  private _positioned = false;

  private tweenActive = false;
  private tweenStartX = 0;
  private tweenStartY = 0;
  private tweenTargetX = 0;
  private tweenTargetY = 0;
  private tweenElapsed = 0;
  private tweenDuration = 220;
  private tweenTickFn: () => void;

  constructor(tokenId: string, ticker: Ticker) {
    super();
    this.tokenId = tokenId;
    this.ticker = ticker;
    this.tweenTickFn = () => this.stepTween();

    this.tokenGfx = new Graphics();
    this.image = new TokenImage(this, this.tokenGfx, ticker, () => this.hideFallback());
    this.conditions = new TokenConditions(this.tokenGfx, ticker);
    this.speaking = new SpeakingRings(this, ticker);
    this.selectionGfx = new Graphics();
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

    this.addChild(this.conditions.auraGfx);
    this.addChild(this.tokenGfx);
    this.addChild(this.selectionGfx);
    this.addChild(this.conditions.ringGfx);
    this.addChild(this.conditions.badgesContainer);
    this.addChild(this.nameText);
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

    this.drawFallback(pxW, pxH, token.character.name, opacity, !url || url !== this.image.loadedUrl);
    this.image.update(url, pxW, pxH, opacity);

    this.drawSelection(cellW, cellH, selected);
    this.updateName(displayName, pxW, pxH);

    this.conditions.update(token.conditions ?? [], pxW, pxH);
    this.speaking.resize(pxW, pxH);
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

  private hideFallback(): void {
    this.tokenGfx.clear();
    this.fallbackText.visible = false;
    this.fallbackKey = '';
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

  setSpeakingLayer(layer: Container | null): void {
    this.speaking.setLayer(layer);
  }

  /** `still` = reduced motion: one quiet ring, no ripples. */
  setSpeaking(speaking: boolean, color: string, level = 2, still = false): void {
    this.speaking.set(speaking, color, level, still);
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
    this.image.destroy();
    if (this.tweenActive) {
      this.ticker.remove(this.tweenTickFn);
      this.tweenActive = false;
    }
    this.conditions.destroy();
    this.speaking.destroy();
    super.destroy(options);
  }
}
