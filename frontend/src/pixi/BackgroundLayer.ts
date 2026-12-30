import { Container, Sprite, Graphics, Texture, ColorMatrixFilter } from 'pixi.js';
import { fetchMedia } from 'src/utils/mediaUrl';

// Assets.load (fetch) et new Image() sans crossOrigin → texImage2D SecurityError WebGL.
// Solution : fetch via Axios (headers auth) → Blob URL same-origin → texImage2D OK.
async function loadTextureFromUrl(url: string): Promise<Texture> {
  const blobUrl = URL.createObjectURL(await fetchMedia(url));

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(blobUrl);
      resolve(Texture.from(img));
    };
    img.onerror = () => {
      URL.revokeObjectURL(blobUrl);
      reject(new Error(`[BackgroundLayer] image load failed: ${url}`));
    };
    img.src = blobUrl;
  });
}

export class BackgroundLayer {
  readonly container: Container;
  private bgSprite: Sprite | null = null;
  private ambientGraphics: Graphics;
  private loadedUrl = '';
  private _destroyed = false;
  private _filter: ColorMatrixFilter | null = null;

  // La grille n'est pas rendue ici : overlay CSS dans PixiStage.vue.
  constructor(parent: Container) {
    this.container = new Container();
    this.ambientGraphics = new Graphics();
    this.container.addChild(this.ambientGraphics);
    parent.addChild(this.container);
  }

  async loadMap(url: string, width: number, height: number): Promise<void> {
    if (!url) return;
    if (url === this.loadedUrl) {
      // Same image, another size (settings of the level).
      this.bgSprite?.setSize(width, height);
      return;
    }
    this.loadedUrl = url;

    let texture: Texture;
    try {
      texture = await loadTextureFromUrl(url);
    } catch (e) {
      console.error('[BackgroundLayer] loadMap failed:', e);
      this.loadedUrl = '';
      return;
    }

    // Stale: newer loadMap called while awaiting, or layer destroyed
    if (url !== this.loadedUrl || this._destroyed) return;

    this._removeSprite();
    this.bgSprite = new Sprite(texture);
    this.bgSprite.width = width;
    this.bgSprite.height = height;
    this.container.addChildAt(this.bgSprite, 0);
  }

  /** A level without an image: the one of the level before goes (and an image still loading is dropped). */
  clearMap(): void {
    this.loadedUrl = '';
    this._removeSprite();
  }

  private _removeSprite(): void {
    if (!this.bgSprite) return;
    this._clearFilter();
    this.container.removeChild(this.bgSprite);
    this.bgSprite.destroy();
    this.bgSprite = null;
  }

  setAmbiance(brightness: number, saturation: number, color: string, width: number, height: number): void {
    if (this._destroyed) return;

    // Only apply ColorMatrixFilter when values are non-neutral.
    // A pass-through filter still goes through FilterPipe which triggers a Pixi.js 8 batcher
    // null-reference bug (_DefaultBatcher2.break) when it's the first renderable in the scene.
    const needsFilter = this.bgSprite && (Math.abs(brightness - 1) > 0.01 || Math.abs(saturation - 1) > 0.01);
    this._clearFilter();
    if (needsFilter && this.bgSprite) {
      const filter = new ColorMatrixFilter();
      filter.brightness(Math.max(0, brightness), false);
      filter.saturate(saturation - 1, true);
      this.bgSprite.filters = [filter];
      this._filter = filter;
    }

    this.ambientGraphics.clear();
    this.ambientGraphics.blendMode = 'normal';
    const isNeutral = !color || color === '#ffffff' || color === '#FFFFFF';
    if (!isNeutral && width && height) {
      const colorNum = parseInt(color.replace('#', ''), 16);
      this.ambientGraphics.rect(0, 0, width, height);
      // Use normal alpha blend — 'multiply' also routes through FilterPipe in Pixi.js 8
      this.ambientGraphics.fill({ color: colorNum, alpha: 0.18 });
    }
  }

  private _clearFilter(): void {
    if (this._filter) {
      if (this.bgSprite) this.bgSprite.filters = null;
      this._filter.destroy();
      this._filter = null;
    }
  }

  destroy(): void {
    this._destroyed = true;
    this._clearFilter();
    this.container.destroy({ children: true });
  }
}
