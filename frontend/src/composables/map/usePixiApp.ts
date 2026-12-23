import { shallowRef } from 'vue';
import { Application } from 'pixi.js';

// Pixi.js 8.14.0 bug: BatcherPipe.break() calls this._activeBatch.break() without null
// guard. Crashes when a pipe calls break() before the first BatcherPipe.buildStart()
// (_activeBatch is undefined until then). Fix: no-op only in that case — nothing is
// batched yet, so there is nothing to flush. The guard MUST use the real private name
// (_activeBatch): guarding a non-existent property turns break() into a permanent no-op,
// which silently reorders non-batched renderables (e.g. ParticleContainer) behind the
// batched content — symptom: weather particles invisible under the map.
function _patchBatcherBreak(app: Application): void {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const batchPipe = (app.renderer as any)?.renderPipes?.batch;
  if (!batchPipe?.break) return;
  const orig = batchPipe.break.bind(batchPipe) as (...args: unknown[]) => void;
  batchPipe.break = function (...args: unknown[]) {
    if (!(this)._activeBatch) return;
    orig(...args);
  };
}

export function usePixiApp() {
  const app = shallowRef<Application | null>(null);

  async function initApp(container: HTMLElement) {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;

    const application = new Application();
    // antialias off: MSAA is costly on software rendering (SwiftShader) and
    // near-invisible here (bitmaps + soft gradients). high-performance picks
    // the dGPU on dual-GPU laptops.
    try {
      await application.init({
        width: w,
        height: h,
        backgroundAlpha: 0,
        antialias: false,
        powerPreference: 'high-performance',
      });
    } catch {
      await application.init({
        width: w,
        height: h,
        backgroundAlpha: 0,
        antialias: false,
        preference: 'webgl',
      });
    }
    // Scene is mostly static — no point rendering 144 fps on HFR screens.
    application.ticker.maxFPS = 60;
    container.appendChild(application.canvas);
    _patchBatcherBreak(application);
    app.value = application;
    return application;
  }

  function destroyApp() {
    if (!app.value) return;
    try {
      app.value.destroy(true);
    } catch (e) {
      console.error('[PixiApp] destroy error:', e);
    }
    app.value = null;
  }

  return { app, initApp, destroyApp };
}
