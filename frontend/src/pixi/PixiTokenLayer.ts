import { Container, Graphics } from 'pixi.js';
import type { Ticker } from 'pixi.js';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import { TokenSprite } from './TokenSprite';
import { tokenLabels } from 'src/utils/tokenLabel';

export class PixiTokenLayer {
  readonly container: Container;
  private sprites = new Map<string, TokenSprite>();
  private hoverGfx: Graphics;
  private ticker: Ticker;
  private _speakingRingsLayer: Container | null = null;

  constructor(parent: Container, ticker: Ticker) {
    this.ticker = ticker;
    this.container = new Container();
    this.hoverGfx = new Graphics();
    this.container.addChild(this.hoverGfx);
    parent.addChild(this.container);
  }

  setSpeakingLayer(layer: Container): void {
    this._speakingRingsLayer = layer;
  }

  /** Reduced motion: speaking rings stay still. */
  reducedMotion = false;

  setTokens(
    tokens: TokenDto[],
    visibleIds: Set<string>,
    selectedId: string | null,
    isMJ: boolean,
    currentUserId: string | null,
    gridSize: number,
    speakingTokenIds?: Map<string, { color: string; level: number }>,
  ): void {
    const seen = new Set<string>();
    // Same character several times on the stage: "Gobelin 1", "Gobelin 2" (same order for everyone).
    const labels = tokenLabels(tokens);

    for (const token of tokens) {
      if (!visibleIds.has(token.id)) {
        // Keep sprite but hide (preserves loaded texture)
        const existing = this.sprites.get(token.id);
        if (existing) {
          existing.visible = false;
          // Its ring lives on another layer: hidden with the token, or it would give it away.
          existing.setSpeaking(false, '#000000');
        }
        continue;
      }

      seen.add(token.id);
      let sprite = this.sprites.get(token.id);
      if (!sprite) {
        sprite = new TokenSprite(token.id, this.ticker);
        this.container.addChild(sprite);
        this.sprites.set(token.id, sprite);
        if (this._speakingRingsLayer) sprite.setSpeakingLayer(this._speakingRingsLayer);
      }
      sprite.visible = true;

      const displayName = isMJ
        ? labels.get(token.id) ?? token.character.name
        : token.character.hideNameForPlayers
          ? ''
          : labels.get(token.id) ?? token.character.name;

      sprite.update(token, gridSize, token.id === selectedId, displayName);

      const ring = speakingTokenIds?.get(token.id);
      sprite.setSpeaking(ring !== undefined, ring?.color ?? '#4ade80', ring?.level ?? 2, this.reducedMotion);
    }

    // Destroy sprites for tokens no longer in the list
    const tokenIds = new Set(tokens.map((t) => t.id));
    for (const [id, sprite] of this.sprites) {
      if (!tokenIds.has(id)) {
        sprite.destroy({ children: true });
        this.sprites.delete(id);
      }
    }
  }

  showHover(x: number, y: number, wCells: number, hCells: number, gridSize: number): void {
    this.hoverGfx.clear();
    const w = wCells * gridSize;
    const h = hCells * gridSize;
    this.hoverGfx
      .rect(x, y, w, h)
      .fill({ color: 0x8b5cf6, alpha: 0.12 })
      .stroke({ color: 0x8b5cf6, width: 2, alpha: 0.85 });
  }

  showGhost(x: number, y: number, wCells: number, hCells: number, gridSize: number): void {
    this.hoverGfx.clear();
    const w = wCells * gridSize;
    const h = hCells * gridSize;
    this.hoverGfx
      .roundRect(x + 2, y + 2, w - 4, h - 4, 6)
      .fill({ color: 0x8b5cf6, alpha: 0.35 })
      .stroke({ color: 0x8b5cf6, width: 2.5, alpha: 1 });
  }

  hideHover(): void {
    this.hoverGfx.clear();
  }

  destroy(): void {
    for (const sprite of this.sprites.values()) {
      sprite.destroy({ children: true });
    }
    this.sprites.clear();
    this.container.destroy({ children: true });
  }
}
