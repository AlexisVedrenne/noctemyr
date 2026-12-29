import { ref, computed, watch } from 'vue';
import { TokenStore } from 'src/stores/token';
import { CombatStore } from 'src/stores/combat';
import { CampaignStore } from 'src/stores/campaign';
import { CharacterStore } from 'src/stores/character';
import { gameSystemRegistry } from 'src/game-systems/core/GameSystemRegistry';
import { publicSheet, tokenSheet } from 'src/game-systems/core/sheetAccess';
import type { CombatTarget } from 'src/game-systems/combatTypes';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';

/**
 * Selected token of the current stage, its character sheet dialog state, and the combat
 * view of it (is it its turn, current combat target).
 */
export function useSelectedTokenSheet(getTokens: () => TokenDto[]) {
  const tokenStore = TokenStore();
  const combatStore = CombatStore();
  const campaignStore = CampaignStore();
  const characterStore = CharacterStore();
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

  const combatTarget = computed((): CombatTarget | null => {
    const id = combatStore.targetParticipantId;
    if (!id) return null;
    const p = combatStore.orderedParticipants.find((x) => x.id === id);
    if (!p) return null;
    const token = tokens.value.find((t) => t.id === p.tokenId);
    // Fiche du token (copie propre si perso non lié), lue via l'adapter du système de jeu.
    // Out of the player's sight, the token is not there: what the campaign tells of its character.
    const character = token ? null : characterStore.currentCharacters.find((c) => c.id === p.characterId);
    const rawSheet = token ? tokenSheet(token) : character?.sheetData;
    const adapter = gameSystemRegistry.get(campaignStore.currentCampaign?.gameSystemKey ?? '')?.adapter;
    // A GM's character seen by a player: no sheet, only what the campaign lets them know.
    const known = token ? publicSheet(token) : character?.publicSheet ?? null;
    const hp = rawSheet && adapter ? adapter.getHp(rawSheet) : null;
    const characterId = token?.character?.id ?? p.characterId;
    return {
      participantId: id,
      ...(characterId ? { characterId } : {}),
      ...(token ? { tokenId: token.id } : {}),
      name: p.name,
      defense: known ? (known.defense ?? undefined) : rawSheet && adapter ? adapter.getDefense(rawSheet) : undefined,
      // Hidden HP arrive as 0 / 0: said unknown rather than "0 left".
      ...(known && (p.hpVisible === false || p.maxHp <= 0)
        ? {}
        : { currentHp: hp?.current ?? p.currentHp, maxHp: hp?.max ?? p.maxHp }),
    };
  });

  return { selectedTokenCharacter, selectedToken, sheetPanelOpen, isSelectedTokenTurn, combatTarget };
}
