import { shallowRef } from 'vue';

export interface GiveState {
  itemId: string;
  itemName: string;
  sourceCharacterId: string;
}

const _state = shallowRef<GiveState | null>(null);

export function useGiveMode() {
  function startGive(state: GiveState) { _state.value = state; }
  function cancelGive() { _state.value = null; }
  return { giveModeState: _state, startGive, cancelGive };
}
