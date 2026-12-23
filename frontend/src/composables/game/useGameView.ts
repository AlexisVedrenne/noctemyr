import { computed, ref } from 'vue';

/** The game seen as the map (GamePage) or as the companion without a map (GameMobilePage). */
export type GameView = 'map' | 'companion';

const KEY = 'noctaris:game-view';

function readChoice(): GameView | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'map' || v === 'companion' ? v : null;
  } catch {
    return null;
  }
}

// One choice for the whole app (both pages read it).
const chosen = ref<GameView | null>(readChoice());

/**
 * Touch screen without a mouse, up to a tablet in landscape (1366 px): phones and tablets get the
 * companion by default; a computer keeps the map, even in a narrow window.
 */
export function isTouchDevice(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  const touchOnly = window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(any-pointer: fine)').matches;
  return touchOnly && Math.max(window.screen.width, window.screen.height) <= 1366;
}

/** Which view this device opens, and the switch between them (remembered on the device). */
export function useGameView() {
  const wantsCompanion = computed(() => (chosen.value ? chosen.value === 'companion' : isTouchDevice()));
  function choose(view: GameView) {
    chosen.value = view;
    try { localStorage.setItem(KEY, view); } catch { /* private mode: this visit only */ }
  }
  return { wantsCompanion, choose };
}
