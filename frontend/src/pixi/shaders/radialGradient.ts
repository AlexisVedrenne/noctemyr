import { Sprite, Texture, RenderTexture, type Renderer } from 'pixi.js';

/**
 * Draw a radial-gradient light onto a temp canvas and upload it to an existing RenderTexture.
 * The canvas is freed immediately after upload — no long-lived double GPU storage.
 *
 * If a LOS polygon is provided (≥ 3 points), clips the gradient with a feathered mask
 * using the same blur+destination-in technique as the original fillLightCanvas.
 */
export function renderGradientToRT(
  renderer: Renderer,
  rt: RenderTexture,
  range: number,
  r: number, g: number, b: number,
  alpha: number,
  brightPct: number,
  polygon?: { x: number; y: number }[],
  cx?: number,
  cy?: number,
): void {
  const size = rt.width;

  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = size;
  tempCanvas.height = size;

  const ctx = tempCanvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(range, range, 0, range, range, range);
  grad.addColorStop(0, `rgba(${r},${g},${b},${alpha})`);
  if (brightPct > 0.01 && brightPct < 0.99) {
    grad.addColorStop(brightPct, `rgba(${r},${g},${b},${alpha})`);
  }
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  if (polygon && polygon.length >= 3 && cx !== undefined && cy !== undefined) {
    const feather = Math.max(3, Math.min(12, range * 0.025));
    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = size;
    maskCanvas.height = size;
    const maskCtx = maskCanvas.getContext('2d')!;
    maskCtx.filter = `blur(${feather}px)`;
    maskCtx.beginPath();
    maskCtx.moveTo(polygon[0]!.x - cx + range, polygon[0]!.y - cy + range);
    for (let i = 1; i < polygon.length; i++) {
      maskCtx.lineTo(polygon[i]!.x - cx + range, polygon[i]!.y - cy + range);
    }
    maskCtx.closePath();
    maskCtx.fillStyle = 'white';
    maskCtx.fill();
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(maskCanvas, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    maskCanvas.width = 0;
  }

  const tempTex = Texture.from(tempCanvas);
  const sprite = new Sprite(tempTex);
  renderer.render({ container: sprite, target: rt, clear: true });
  sprite.destroy();
  tempTex.destroy(true);
  tempCanvas.width = 0;
}

/**
 * Allocate a new RenderTexture and draw the gradient (+ optional LOS clip) onto it.
 */
export function makeGradientRT(
  renderer: Renderer,
  range: number,
  r: number, g: number, b: number,
  alpha: number,
  brightPct: number,
  polygon?: { x: number; y: number }[],
  cx?: number,
  cy?: number,
): RenderTexture {
  const size = Math.min(8192, Math.max(4, Math.ceil(range * 2)));
  const rt = RenderTexture.create({ width: size, height: size });
  renderGradientToRT(renderer, rt, range, r, g, b, alpha, brightPct, polygon, cx, cy);
  return rt;
}

/**
 * Draw (or redraw) a white radial eraser onto an existing RenderTexture.
 * Same hybrid canvas→RT pattern as renderGradientToRT — canvas freed immediately after upload.
 */
export function renderEraserToRT(
  renderer: Renderer,
  rt: RenderTexture,
  range: number,
  brightPct: number,
  polygon?: { x: number; y: number }[],
  cx?: number,
  cy?: number,
): void {
  const size = rt.width;

  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = size;
  tempCanvas.height = size;

  const ctx = tempCanvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(range, range, 0, range, range, range);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  if (brightPct > 0.01 && brightPct < 0.99) {
    grad.addColorStop(brightPct, 'rgba(255,255,255,1)');
  }
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  if (polygon && polygon.length >= 3 && cx !== undefined && cy !== undefined) {
    const feather = Math.max(3, Math.min(12, range * 0.025));
    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = size;
    maskCanvas.height = size;
    const maskCtx = maskCanvas.getContext('2d')!;
    maskCtx.filter = `blur(${feather}px)`;
    maskCtx.beginPath();
    maskCtx.moveTo(polygon[0]!.x - cx + range, polygon[0]!.y - cy + range);
    for (let i = 1; i < polygon.length; i++) {
      maskCtx.lineTo(polygon[i]!.x - cx + range, polygon[i]!.y - cy + range);
    }
    maskCtx.closePath();
    maskCtx.fillStyle = 'white';
    maskCtx.fill();
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(maskCanvas, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    maskCanvas.width = 0;
  }

  const tempTex = Texture.from(tempCanvas);
  const sprite = new Sprite(tempTex);
  renderer.render({ container: sprite, target: rt, clear: true });
  sprite.destroy();
  tempTex.destroy(true);
  tempCanvas.width = 0;
}

/**
 * Allocate a new RenderTexture and draw the eraser (+ optional LOS clip) onto it.
 */
export function makeEraserRT(
  renderer: Renderer,
  range: number,
  brightPct: number,
  polygon?: { x: number; y: number }[],
  cx?: number,
  cy?: number,
): RenderTexture {
  const size = Math.min(8192, Math.max(4, Math.ceil(range * 2)));
  const rt = RenderTexture.create({ width: size, height: size });
  renderEraserToRT(renderer, rt, range, brightPct, polygon, cx, cy);
  return rt;
}
