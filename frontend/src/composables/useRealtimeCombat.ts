import { realtime } from 'src/boot/realtime';
import clientId from 'src/plugin/clientId';
import { CombatStore } from 'src/stores/combat';
import type { CombatSessionDto } from 'src/interfaces/api/combat/combatSessionDto';
import type { CombatParticipantDto } from 'src/interfaces/api/combat/combatParticipantDto';

export function useRealtimeCombat(getCampaignId: () => string | null) {
  const combatStore = CombatStore();


  realtime.setHandlers({
    onCombatStarted: (campaignId: string, session: CombatSessionDto, originClientId: string) => {
      if (originClientId === clientId) return;
      if (getCampaignId() !== campaignId) return;
      combatStore.setSession(session);
    },
    onCombatEnded: (campaignId: string, _sessionId: string, originClientId: string) => {
      if (originClientId === clientId) return;
      if (getCampaignId() !== campaignId) return;
      combatStore.setSession(null);
    },
    onCombatParticipantAdded: (
      campaignId: string,
      participant: CombatParticipantDto,
      originClientId: string,
    ) => {
      if (originClientId === clientId) return;
      if (getCampaignId() !== campaignId) return;
      combatStore.upsertParticipant(participant);
    },
    onCombatParticipantUpdated: (
      campaignId: string,
      participant: CombatParticipantDto,
      originClientId: string,
    ) => {
      if (originClientId === clientId) return;
      if (getCampaignId() !== campaignId) return;
      combatStore.upsertParticipant(participant);
    },
    onCombatParticipantRemoved: (
      campaignId: string,
      participantId: string,
      originClientId: string,
    ) => {
      if (originClientId === clientId) return;
      if (getCampaignId() !== campaignId) return;
      combatStore.removeParticipantById(participantId);
    },
    onCombatTurnAdvanced: (
      campaignId: string,
      session: CombatSessionDto,
      originClientId: string,
    ) => {
      if (originClientId === clientId) return;
      if (getCampaignId() !== campaignId) return;
      combatStore.setSession(session);
    },
    onCombatSessionUpdated: (
      campaignId: string,
      session: CombatSessionDto,
      originClientId: string,
    ) => {
      if (originClientId === clientId) return;
      if (getCampaignId() !== campaignId) return;
      combatStore.setSession(session);
    },
  });
}
