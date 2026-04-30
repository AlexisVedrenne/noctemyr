import { shallowRef } from 'vue';
import { Application } from 'pixi.js';

export function usePixiApp() {
  const app = shallowRef<Application | null>(null);

  async function initApp(container: HTMLElement) {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;

    const application = new Application();
    await application.init({
      width: w,
      height: h,
      backgroundAlpha: 0,
      antialias: true,
    });
    container.appendChild(application.canvas);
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
