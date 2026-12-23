import type { CombatSessionDto } from 'src/interfaces/api/combat/combatSessionDto';
import type { CombatParticipantDto } from 'src/interfaces/api/combat/combatParticipantDto';
import type { ServerEvents } from './serverEvents';

/** Combat. */
export interface CombatHandlers {
  onCombatStarted?: (campaignId: string, session: CombatSessionDto, originClientId: string) => void;
  onCombatEnded?: (campaignId: string, sessionId: string, originClientId: string) => void;
  onCombatParticipantAdded?: (campaignId: string, participant: CombatParticipantDto, originClientId: string) => void;
  onCombatParticipantUpdated?: (campaignId: string, participant: CombatParticipantDto, originClientId: string) => void;
  onCombatParticipantRemoved?: (campaignId: string, participantId: string, originClientId: string) => void;
  onCombatTurnAdvanced?: (campaignId: string, session: CombatSessionDto, originClientId: string) => void;
  onCombatSessionUpdated?: (campaignId: string, session: CombatSessionDto, originClientId: string) => void;
}

export const combatEvents: ServerEvents<CombatHandlers> = {
  CombatStarted: true,
  CombatEnded: true,
  CombatParticipantAdded: true,
  CombatParticipantUpdated: true,
  CombatParticipantRemoved: true,
  CombatTurnAdvanced: true,
  CombatSessionUpdated: true,
};
