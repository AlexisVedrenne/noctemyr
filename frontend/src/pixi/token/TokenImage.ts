import { Sprite, type Container, type Ticker } from 'pixi.js';
import { loadTextureCached } from '../PixiTextureCache';
import { PAD } from './tokenLayout';

/** Image of a token: loaded once per address, cross-faded when it changes. */
export class TokenImage {
  loadedUrl = '';
  private host: Container;
  private under: Container;
  private ticker: Ticker;
  private onShown: () => void;
  private sprite: Sprite | null = null;

  private fadeActive = false;
  private fadeFromSprite: Sprite | null = null;
  private fadeToSprite: Sprite | null = null;
  private fadeTargetOpacity = 1;
  private fadeElapsed = 0;
  private readonly fadeDuration = 280;
  private fadeTickFn = () => this.stepFade();

  /** The image goes in `host`, just above `under`; `onShown` = it replaces the fallback drawing. */
  constructor(host: Container, under: Container, ticker: Ticker, onShown: () => void) {
    this.host = host;
    this.under = under;
    this.ticker = ticker;
    this.onShown = onShown;
  }

  update(url: string | null, w: number, h: number, opacity: number): void {
    if (url && url !== this.loadedUrl) {
      void this.load(url, w, h, opacity);
    } else if (this.sprite) {
      this.sprite.width = w;
      this.sprite.height = h;
      this.sprite.alpha = opacity;
    }
  }

  private async load(url: string, w: number, h: number, opacity: number): Promise<void> {
    this.loadedUrl = url;
    try {
      const texture = await loadTextureCached(url);
      if (this.loadedUrl !== url || this.host.destroyed) return;

      const newSprite = new Sprite();
      newSprite.texture = texture;
      newSprite.position.set(PAD, PAD);
      newSprite.width = w;
      newSprite.height = h;

      if (this.sprite) {
        // Cross-fade: old sprite fades out, new sprite fades in
        newSprite.alpha = 0;
        this.host.addChildAt(newSprite, this.host.getChildIndex(this.sprite) + 1);
        if (this.fadeActive) {
          // Abort previous fade — remove dangling sprites
          this.ticker.remove(this.fadeTickFn);
          if (this.fadeToSprite && !this.fadeToSprite.destroyed) this.fadeToSprite.destroy();
          if (this.fadeFromSprite && !this.fadeFromSprite.destroyed) this.fadeFromSprite.destroy();
          this.fadeActive = false;
        }
        this.fadeFromSprite = this.sprite;
        this.fadeToSprite = newSprite;
        this.fadeTargetOpacity = opacity;
        this.fadeElapsed = 0;
        this.sprite = newSprite;
        this.fadeActive = true;
        this.ticker.add(this.fadeTickFn);
      } else {
        // First load — fade in from 0
        newSprite.alpha = 0;
        this.host.addChildAt(newSprite, this.host.getChildIndex(this.under) + 1);
        this.sprite = newSprite;
        this.fadeFromSprite = null;
        this.fadeToSprite = newSprite;
        this.fadeTargetOpacity = opacity;
        this.fadeElapsed = 0;
        if (!this.fadeActive) {
          this.fadeActive = true;
          this.ticker.add(this.fadeTickFn);
        }
      }
      this.onShown();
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

  /** Stops the fade; the sprites are destroyed with their host. */
  destroy(): void {
    if (this.fadeActive) {
      this.ticker.remove(this.fadeTickFn);
      this.fadeActive = false;
    }
  }
}
