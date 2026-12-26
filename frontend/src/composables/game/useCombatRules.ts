import { CombatStore } from 'src/stores/combat';
import { CampaignStore } from 'src/stores/campaign';
import { TokenStore } from 'src/stores/token';
import { CharacterStore } from 'src/stores/character';
import { computed } from 'vue';
import session from 'src/plugin/localStorage';
import type { CombatHpKind } from 'src/interfaces/api/combat/applyCombatHpDto';
import type { CombatParticipantDto } from 'src/interfaces/api/combat/combatParticipantDto';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import { gameSystemRegistry } from 'src/game-systems/core/GameSystemRegistry';
import { publicSheet, saveSheet, tokenSheet } from 'src/game-systems/core/sheetAccess';

/**
 * Game-system rules used by the combat tracker: participant HP (initiative is rolled by the server).
 * HP of a participant with a token come from the sheet (the token's own sheet when the
 * character is not linked, the system's defaults for a sheet never saved); the participant's HP
 * back entries without token, and a GM's character seen by a player (its sheet is not sent).
 */
export function useCombatRules() {
  const combatStore = CombatStore();
  const campaignStore = CampaignStore();
  const tokenStore = TokenStore();
  const characterStore = CharacterStore();

  function getAdapter() {
    return gameSystemRegistry.get(campaignStore.currentCampaign?.gameSystemKey ?? '')?.adapter;
  }

  function participantToken(p: CombatParticipantDto): TokenDto | null {
    if (!p.tokenId) return null;
    return tokenStore.allTokens.find((t) => t.id === p.tokenId) ?? null;
  }

  /** HP read from the sheet (max derived by the game system, not editable here). */
  function isSheetBacked(p: CombatParticipantDto): boolean {
    const token = participantToken(p);
    return !!(token?.character && getAdapter()) && !publicSheet(token);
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

  /** Campaign setting "players see HP" (combat tab of the campaign settings). */
  const showHpToPlayers = computed(() => {
    const s = campaignStore.currentCampaign?.settingsJson;
    if (!s) return true;
    try { return (JSON.parse(s) as { combat?: { showHpToPlayers?: boolean } })?.combat?.showHpToPlayers ?? true; } catch { return true; }
  });

  /**
   * HP of this participant may be shown (bar, value, "down"): GM, the player's own characters,
   * otherwise only when the setting allows it and the participant's HP are not hidden.
   */
  function canSeeHp(p: CombatParticipantDto, isMJ: boolean): boolean {
    return isMJ || isOwnParticipant(p) || (showHpToPlayers.value && p.hpVisible !== false);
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

  return { isSheetBacked, participantHp, setParticipantHp, canEditHp, applyHp, showHpToPlayers, canSeeHp };
}
