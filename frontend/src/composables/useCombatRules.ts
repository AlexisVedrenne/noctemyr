import { CombatStore } from 'src/stores/combat';
import { CampaignStore } from 'src/stores/campaign';
import { TokenStore } from 'src/stores/token';
import type { CombatParticipantDto } from 'src/interfaces/api/combat/combatParticipantDto';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import { gameSystemRegistry } from 'src/game-systems/core/GameSystemRegistry';
import { saveSheet, tokenSheet } from 'src/game-systems/core/sheetAccess';

export interface InitiativeRoll {
  roll: number;
  bonus: number;
  total: number;
  die: number;
}

/**
 * Game-system rules used by the combat tracker: initiative rolls and participant HP.
 * HP of a participant with a token come from the sheet (the token's own sheet when the
 * character is not linked); the participant's HP only back entries without token.
 */
export function useCombatRules() {
  const combatStore = CombatStore();
  const campaignStore = CampaignStore();
  const tokenStore = TokenStore();

  function getAdapter() {
    return gameSystemRegistry.get(campaignStore.currentCampaign?.gameSystemKey ?? '')?.adapter;
  }

  function rollInitiative(sheetData = ''): InitiativeRoll {
    const adapter = getAdapter();
    const die = adapter?.getInitiativeDie?.() ?? 20;
    const roll = Math.floor(Math.random() * die) + 1;
    const bonus = adapter?.getInitiativeBonus(sheetData) ?? 0;
    return { roll, bonus, total: roll + bonus, die };
  }

  function rollInitiativeForToken(token: TokenDto): number {
    return rollInitiative(tokenSheet(token) ?? '').total;
  }

  function participantToken(p: CombatParticipantDto): TokenDto | null {
    if (!p.tokenId) return null;
    return tokenStore.allTokens.find((t) => t.id === p.tokenId) ?? null;
  }

  /** HP read from the sheet (max derived by the game system, not editable here). */
  function isSheetBacked(p: CombatParticipantDto): boolean {
    const token = participantToken(p);
    return !!(token?.character && tokenSheet(token) && getAdapter());
  }

  function participantHp(p: CombatParticipantDto): { current: number; max: number } {
    const token = participantToken(p);
    const adapter = getAdapter();
    if (isSheetBacked(p) && adapter) return adapter.getHp(tokenSheet(token) ?? '');
    return { current: p.currentHp, max: p.maxHp };
  }

  async function setParticipantHp(p: CombatParticipantDto, current: number, max?: number) {
    if (!campaignStore.currentCampaignId || !combatStore.session) return;
    const token = participantToken(p);
    const adapter = getAdapter();
    if (token?.character && isSheetBacked(p) && adapter) {
      await saveSheet({ characterId: token.character.id, tokenId: token.id }, adapter.getHpPatch(current));
    }
    // Mirror on the participant (fallback for entries without token, players' HP bar).
    await combatStore.updateParticipant(
      campaignStore.currentCampaignId,
      combatStore.session.id,
      p.id,
      max === undefined ? { currentHp: current } : { currentHp: current, maxHp: max },
    );
  }

  return { rollInitiative, rollInitiativeForToken, isSheetBacked, participantHp, setParticipantHp };
}
