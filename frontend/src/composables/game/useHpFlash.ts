import { onBeforeUnmount, ref, watch } from 'vue';

export type HpFlash = 'hit' | 'heal';

/**
 * Brief flash when a HP value goes down (hit) or up (heal), for the HP bars of
 * the game HUD. `values` maps an id (member, token) to its current HP; a new id
 * or a missing value never flashes. CSS: `.hp--hit` / `.hp--heal` (seuil-game.css).
 */
export function useHpFlash(values: () => Record<string, number | null | undefined>) {
  const flashes = ref<Record<string, HpFlash>>({});
  const timers = new Map<string, ReturnType<typeof setTimeout>>();

  function clear(id: string) {
    const next = { ...flashes.value };
    delete next[id];
    flashes.value = next;
    timers.delete(id);
  }

  watch(values, (now, before) => {
    if (!before) return;
    for (const [id, value] of Object.entries(now)) {
      const old = before[id];
      if (value == null || old == null || value === old) continue;
      flashes.value = { ...flashes.value, [id]: value < old ? 'hit' : 'heal' };
      const pending = timers.get(id);
      if (pending) clearTimeout(pending);
      timers.set(id, setTimeout(() => clear(id), 700));
    }
  });

  onBeforeUnmount(() => timers.forEach(clearTimeout));
  return flashes;
}
