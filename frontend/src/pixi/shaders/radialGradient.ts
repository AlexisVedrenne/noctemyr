import { Sprite, Texture, RenderTexture, type Renderer } from 'pixi.js';

/**
 * Linear resolution factor for light/eraser RenderTextures.
 * Gradients are soft — rendering at half res then scaling the display sprite
 * by 1/GRADIENT_RT_SCALE is visually identical and divides VRAM + upload by 4.
 * Display sprites (or their wrappers) MUST compensate with scale 1/GRADIENT_RT_SCALE.
 */
export const GRADIENT_RT_SCALE = 0.5;

/**
 * Draw a radial gradient onto a temp canvas and upload it to an existing
 * RenderTexture. The canvas is freed immediately after upload — no long-lived
 * double GPU storage. The RT may be smaller than range*2 (downscaled): drawing
 * is scaled by rt.width / (range*2).
 *
 * If a LOS polygon is provided (≥ 3 points), clips the gradient with a
 * feathered mask (blur + destination-in).
 *
 * White (255,255,255, alpha 1) gradient = eraser.
 */
function renderRadialToRT(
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
  const s = size / (range * 2);

  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = size;
  tempCanvas.height = size;

  const ctx = tempCanvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);
  ctx.scale(s, s);

  const grad = ctx.createRadialGradient(range, range, 0, range, range, range);
  grad.addColorStop(0, `rgba(${r},${g},${b},${alpha})`);
  if (brightPct > 0.01 && brightPct < 0.99) {
    grad.addColorStop(brightPct, `rgba(${r},${g},${b},${alpha})`);
  }
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, range * 2, range * 2);

  if (polygon && polygon.length >= 3 && cx !== undefined && cy !== undefined) {
    const feather = Math.max(3, Math.min(12, range * 0.025)) * s;
    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = size;
    maskCanvas.height = size;
    const maskCtx = maskCanvas.getContext('2d')!;
    maskCtx.scale(s, s);
    maskCtx.filter = `blur(${feather}px)`;
    maskCtx.beginPath();
    maskCtx.moveTo(polygon[0]!.x - cx + range, polygon[0]!.y - cy + range);
    for (let i = 1; i < polygon.length; i++) {
      maskCtx.lineTo(polygon[i]!.x - cx + range, polygon[i]!.y - cy + range);
    }
    maskCtx.closePath();
    maskCtx.fillStyle = 'white';
    maskCtx.fill();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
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

function makeRT(range: number): RenderTexture {
  const size = Math.min(8192, Math.max(4, Math.ceil(range * 2 * GRADIENT_RT_SCALE)));
  return RenderTexture.create({ width: size, height: size });
}

/** Redraw a colored gradient onto an existing RT (same size — no alloc). */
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
  renderRadialToRT(renderer, rt, range, r, g, b, alpha, brightPct, polygon, cx, cy);
}

/** Allocate a downscaled RT and draw the colored gradient (+ optional LOS clip). */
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
  const rt = makeRT(range);
  renderRadialToRT(renderer, rt, range, r, g, b, alpha, brightPct, polygon, cx, cy);
  return rt;
}

/** Redraw a white eraser gradient onto an existing RT (same size — no alloc). */
export function renderEraserToRT(
  renderer: Renderer,
  rt: RenderTexture,
  range: number,
  brightPct: number,
  polygon?: { x: number; y: number }[],
  cx?: number,
  cy?: number,
): void {
  renderRadialToRT(renderer, rt, range, 255, 255, 255, 1, brightPct, polygon, cx, cy);
}

/** Allocate a downscaled RT and draw the white eraser (+ optional LOS clip). */
export function makeEraserRT(
  renderer: Renderer,
  range: number,
  brightPct: number,
  polygon?: { x: number; y: number }[],
  cx?: number,
  cy?: number,
): RenderTexture {
  const rt = makeRT(range);
  renderRadialToRT(renderer, rt, range, 255, 255, 255, 1, brightPct, polygon, cx, cy);
  return rt;
}
