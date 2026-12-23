import { readonly, ref } from 'vue';

/**
 * The entry screen of the home page ("Le Seuil"): shown once per browser session.
 * "Revoir le seuil" (sound panel) asks for it again.
 */
const STORAGE_KEY = 'noctaris_threshold_seen';
const replays = ref(0);
/** Set by the sign-in page once crossed: the home page then only brings its stage forward. */
let arriving = false;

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

/** The sign-in page was the threshold: seen for this session, and the stage comes forward. */
function markArrival(): void {
  markSeen();
  arriving = true;
}

/** True once after a sign-in through the door. */
function takeArrival(): boolean {
  const was = arriving;
  arriving = false;
  return was;
}

export function useThreshold() {
  return { seen, markSeen, requestReplay, replays: readonly(replays), markArrival, takeArrival };
}
