import { ref, computed, watch } from 'vue';
import { TokenStore } from 'src/stores/token';
import { CombatStore } from 'src/stores/combat';
import { useCombatTarget } from 'src/composables/game/useCombatTarget';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';

/**
 * Selected token of the current stage, its character sheet dialog state, and the combat
 * view of it (is it its turn, current combat target).
 */
export function useSelectedTokenSheet(getTokens: () => TokenDto[]) {
  const tokenStore = TokenStore();
  const combatStore = CombatStore();
  const tokens = computed(() => getTokens());

  const selectedTokenCharacter = computed(() => {
    const id = tokenStore.selected.tokenId;
    if (!id) return null;
    return tokens.value.find((t) => t.id === id)?.character ?? null;
  });

  // Character sheet left panel
  const selectedToken = computed(() => {
    const id = tokenStore.selected.tokenId;
    if (!id) return null;
    return tokens.value.find((t) => t.id === id) ?? null;
  });

  const sheetPanelOpen = ref(false);
  watch(() => tokenStore.selected.tokenId, (id) => {
    if (!id) { sheetPanelOpen.value = false; return; }
    if (combatStore.hasActiveSession) {
      sheetPanelOpen.value = !!(tokens.value.find((t) => t.id === id)?.character);
    }
  });

  const isSelectedTokenTurn = computed(() => {
    const active = combatStore.activeParticipant;
    return !!active && active.tokenId === selectedToken.value?.id;
  });

  const combatTarget = useCombatTarget(() => tokens.value);

  return { selectedTokenCharacter, selectedToken, sheetPanelOpen, isSelectedTokenTurn, combatTarget };
}
