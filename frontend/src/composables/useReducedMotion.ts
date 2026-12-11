import { computed, readonly, ref, watch } from 'vue';

/**
 * Less motion: asked by the system (prefers-reduced-motion, followed live) or by
 * the user's own setting ("Animations réduites" in the profile, remembered on
 * this device). Either one is enough.
 *
 * `html.reduce-motion` mirrors it for the CSS: under `body.seuil`, animations and
 * transitions become instant (seuil.css). Components that animate in script
 * (particles, depth, tilt) read `reduced`.
 */
const STORAGE_KEY = 'noctaris_reduced_motion';

const query = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
const system = ref(query?.matches ?? false);
query?.addEventListener('change', (e) => { system.value = e.matches; });

function readSetting(): boolean {
  try { return localStorage.getItem(STORAGE_KEY) === 'true'; } catch { return false; }
}
const user = ref(readSetting());

const reduced = computed(() => system.value || user.value);
watch(reduced, (on) => {
  if (typeof document !== 'undefined') document.documentElement.classList.toggle('reduce-motion', on);
}, { immediate: true });

function setUserReduced(on: boolean): void {
  user.value = on;
  try { localStorage.setItem(STORAGE_KEY, String(on)); } catch { /* private mode: kept for this visit */ }
}

export function useReducedMotion() {
  return { reduced, userReduced: readonly(user), systemReduced: readonly(system), setUserReduced };
}
