import { readonly, ref } from 'vue';

/**
 * The entry screen of the home page ("Le Seuil"): shown once per browser session.
 * "Revoir le seuil" (sound panel) asks for it again.
 */
const STORAGE_KEY = 'noctaris_threshold_seen';
const replays = ref(0);

function seen(): boolean {
  try { return sessionStorage.getItem(STORAGE_KEY) === '1'; } catch { return true; }
}

function markSeen(): void {
  try { sessionStorage.setItem(STORAGE_KEY, '1'); } catch { /* private mode */ }
}

/** Shows it again: now if the home page is open, otherwise when it opens. */
function requestReplay(): void {
  try { sessionStorage.removeItem(STORAGE_KEY); } catch { /* private mode */ }
  replays.value++;
}

export function useThreshold() {
  return { seen, markSeen, requestReplay, replays: readonly(replays) };
}
