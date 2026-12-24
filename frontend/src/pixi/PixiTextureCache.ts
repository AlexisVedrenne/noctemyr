import { Texture } from 'pixi.js';
import { fetchMedia } from 'src/utils/mediaUrl';

const _cache = new Map<string, Promise<Texture>>();

export async function loadTextureCached(url: string): Promise<Texture> {
  const hit = _cache.get(url);
  if (hit) return hit;

  // Axios → Blob URL same-origin avoids WebGL texImage2D SecurityError.
  // Mirror of BackgroundLayer.loadTextureFromUrl pattern.
  const p: Promise<Texture> = (async () => {
    const blobUrl = URL.createObjectURL(await fetchMedia(url));
    return new Promise<Texture>((resolve, reject) => {
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(blobUrl); resolve(Texture.from(img)); };
      img.onerror = () => { URL.revokeObjectURL(blobUrl); reject(new Error(`[PixiTextureCache] failed: ${url}`)); };
      img.src = blobUrl;
    });
  })();

  _cache.set(url, p);
  // A failure is not kept: the next draw tries again.
  p.catch(() => _cache.delete(url));
  return p;
}

export function clearTextureCache(): void {
  _cache.clear();
}
