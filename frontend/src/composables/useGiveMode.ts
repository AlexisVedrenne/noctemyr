import { shallowRef } from 'vue';
import type { InventoryRef } from 'src/stores/inventory';

export interface GiveState {
  itemId: string;
  itemName: string;
  /** How many of the stack are given. */
  quantity: number;
  /** Inventory the item comes from. */
  source: InventoryRef;
}

const _state = shallowRef<GiveState | null>(null);

/** Give mode: an item waits for a click on the receiving token (banner on the map, Escape cancels). */
export function useGiveMode() {
  function startGive(state: GiveState) { _state.value = state; }
  function cancelGive() { _state.value = null; }
  return { giveModeState: _state, startGive, cancelGive };
}
