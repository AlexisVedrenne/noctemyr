import { onMounted, onBeforeUnmount } from 'vue';

/**
 * Keeps the screen on while the page is mounted AND visible (a phone lying on the table during
 * the session). The browser drops the lock as soon as the page is hidden (other app, locked
 * screen, tab in the background): the phone then sleeps and locks as usual. It is asked again
 * only when the page comes back into view, never while hidden. Released when the page leaves.
 * Unsupported browser / refusal (battery saver): nothing happens.
 */
export function useWakeLock(): void {
  let lock: WakeLockSentinel | null = null;
  let active = false;

  async function request() {
    if (!active || lock || document.visibilityState !== 'visible' || !('wakeLock' in navigator)) return;
    try {
      const sentinel = await navigator.wakeLock.request('screen');
      // The page may have left or been hidden while waiting: let it go at once.
      if (!active || document.visibilityState !== 'visible') {
        void sentinel.release();
        return;
      }
      lock = sentinel;
      sentinel.addEventListener('release', () => { if (lock === sentinel) lock = null; });
    } catch {
      /* refused (battery saver, no user gesture yet): the screen sleeps as usual */
    }
  }

  function release() {
    const sentinel = lock;
    lock = null;
    if (sentinel && !sentinel.released) void sentinel.release();
  }

  function onVisibility() {
    if (document.visibilityState === 'visible') void request();
    else release();
  }

  onMounted(() => {
    active = true;
    document.addEventListener('visibilitychange', onVisibility);
    // iOS asks for a user gesture: the first tap on the page also tries.
    document.addEventListener('pointerdown', onFirstTap, { once: true });
    void request();
  });
  function onFirstTap() { void request(); }

  onBeforeUnmount(() => {
    active = false;
    document.removeEventListener('visibilitychange', onVisibility);
    document.removeEventListener('pointerdown', onFirstTap);
    release();
  });
}
