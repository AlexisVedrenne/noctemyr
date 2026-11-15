import { ref, computed, watch } from 'vue';
import { TokenStore } from 'src/stores/token';
import { CombatStore } from 'src/stores/combat';
import type { CombatTarget } from 'src/game-systems/combatTypes';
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

  // const selectedTokenCanEdit = computed(() =>
  //   isMJ.value || selectedToken.value?.character?.owner?.id === currentUserId.value,
  // );

  const isSelectedTokenTurn = computed(() => {
    const active = combatStore.activeParticipant;
    return !!active && active.tokenId === selectedToken.value?.id;
  });

  const combatTarget = computed((): CombatTarget | null => {
    const id = combatStore.targetParticipantId;
    if (!id) return null;
    const p = combatStore.orderedParticipants.find((x) => x.id === id);
    if (!p) return null;
    const token = tokens.value.find((t) => t.id === p.tokenId);
    const rawSheet = token?.character?.sheetData;
    let defense: number | undefined;
    let sheetHp: number | undefined;
    let sheetMaxHp: number | undefined;
    if (rawSheet) {
      try {
        const parsed = JSON.parse(rawSheet) as Record<string, unknown>;
        defense = parsed.defense as number | undefined;
        sheetHp = parsed.pvCurrent as number | undefined;
        sheetMaxHp = parsed.pvMax as number | undefined;
      } catch { /* */ }
    }
    const characterId = token?.character?.id ?? p.characterId;
    return {
      participantId: id,
      ...(characterId ? { characterId } : {}),
      name: p.name,
      defense,
      currentHp: sheetHp ?? p.currentHp,
      maxHp: sheetMaxHp ?? p.maxHp,
    };
  });

  return { selectedTokenCharacter, selectedToken, sheetPanelOpen, isSelectedTokenTurn, combatTarget };
}
