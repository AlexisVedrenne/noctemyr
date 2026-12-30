import { computed } from 'vue';
import type { CombatTarget } from 'src/game-systems/combatTypes';
import { gameSystemRegistry } from 'src/game-systems/core/GameSystemRegistry';
import { publicSheet, tokenSheet } from 'src/game-systems/core/sheetAccess';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import { CampaignStore } from 'src/stores/campaign';
import { CharacterStore } from 'src/stores/character';
import { CombatStore } from 'src/stores/combat';

/** The participant aimed at in the combat panel, as the sheets and the shortcuts read it (map and companion). */
export function useCombatTarget(tokens: () => TokenDto[]) {
  const combatStore = CombatStore();
  const campaignStore = CampaignStore();
  const characterStore = CharacterStore();
  return computed((): CombatTarget | null => {
    const id = combatStore.targetParticipantId;
    if (!id) return null;
    const p = combatStore.orderedParticipants.find((x) => x.id === id);
    if (!p) return null;
    const token = tokens().find((t) => t.id === p.tokenId);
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
}
