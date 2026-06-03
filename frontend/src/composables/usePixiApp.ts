import { shallowRef } from 'vue';
import { Application } from 'pixi.js';

// Pixi.js 8.14.0 bug: DefaultBatcher.break() calls this._batcher.clear() without null guard.
// Crashes when GraphicsPipe or FilterPipe calls break() before any sprite has been batched
// (_batcher is null until the first BatcherPipe.buildStart()). Fix: swallow the null-deref
// inside BatcherPipe.break() — a no-op when no batch was started is correct behavior.
function _patchBatcherBreak(app: Application): void {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const batchPipe = (app.renderer as any)?.renderPipes?.batch;
  if (!batchPipe?.break) return;
  const orig = batchPipe.break.bind(batchPipe) as (...args: unknown[]) => void;
  batchPipe.break = function (...args: unknown[]) {
    if (!(this)._batcher) return;
    orig(...args);
  };
}

export function usePixiApp() {
  const app = shallowRef<Application | null>(null);

  async function initApp(container: HTMLElement) {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;

    const application = new Application();
    try {
      await application.init({
        width: w,
        height: h,
        backgroundAlpha: 0,
        antialias: true,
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
