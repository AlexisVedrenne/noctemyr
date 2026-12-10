import { readonly, ref } from 'vue';

/**
 * "Less motion" asked by the system (prefers-reduced-motion), followed live.
 * A profile setting "Animations réduites" will join it (Le Seuil, step 5).
 */
const query = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
const reduced = ref(query?.matches ?? false);
query?.addEventListener('change', (e) => { reduced.value = e.matches; });

export function useReducedMotion() {
  return { reduced: readonly(reduced) };
}
