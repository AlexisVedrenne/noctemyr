import { CombatStore } from 'src/stores/combat';
import { CampaignStore } from 'src/stores/campaign';
import { TokenStore } from 'src/stores/token';
import { CharacterStore } from 'src/stores/character';
import session from 'src/plugin/localStorage';
import type { CombatHpKind } from 'src/interfaces/api/combat/applyCombatHpDto';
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
  const characterStore = CharacterStore();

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

  /** Participant of a character owned by the current user. */
  function isOwnParticipant(p: CombatParticipantDto): boolean {
    const userId = session.getUser()?.id;
    if (!userId || !p.characterId) return false;
    const ownerId = characterStore.getCharacters.find((c) => c.id === p.characterId)?.owner?.id
      ?? participantToken(p)?.character?.owner?.id;
    return ownerId === userId;
  }

  /** GM: any participant; player: their own characters (same rule as the server). */
  function canEditHp(p: CombatParticipantDto, isMJ: boolean): boolean {
    return isMJ || isOwnParticipant(p);
  }

  /** Damage / heal through the server (sheet, participant and chat log in one call). */
  async function applyHp(participantIds: string[], amount: number, kind: CombatHpKind): Promise<boolean> {
    if (!campaignStore.currentCampaignId || !combatStore.session || participantIds.length === 0) return false;
    return combatStore.applyHp(campaignStore.currentCampaignId, combatStore.session.id, { participantIds, amount, kind });
  }

  return { rollInitiative, rollInitiativeForToken, isSheetBacked, participantHp, setParticipantHp, canEditHp, applyHp };
}
