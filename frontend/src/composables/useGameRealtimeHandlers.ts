import type { Ref } from 'vue';
import { realtime } from 'src/boot/realtime';
import { MapStore } from 'src/stores/map';
import { TokenStore } from 'src/stores/token';
import { MapPinStore } from 'src/stores/mapPin';
import { JournalStore } from 'src/stores/journal';
import { InventoryStore } from 'src/stores/inventory';
import { CampaignStore } from 'src/stores/campaign';
import session from 'src/plugin/localStorage';
import type { PixiStageApi } from 'src/composables/useTokenInteraction';

export function useGameRealtimeHandlers(
  pixiStageRef: Ref<PixiStageApi | null>,
  spawnPing: (x: number, y: number, senderName: string, senderId?: string) => void,
  setRemoteRuler: (senderId: string, senderName: string, senderColor: string, fromX: number | null, fromY: number | null, toX: number | null, toY: number | null) => void,
  spawnRemoteStroke: (senderId: string, senderColor: string, points: number[]) => void,
  onSpeakingChanged: (userId: string, tokenId: string, speaking: boolean) => void,
) {
  const map = MapStore();
  const tokenStore = TokenStore();
  const pinStore = MapPinStore();
  const journalStore = JournalStore();
  const inventoryStore = InventoryStore();
  const campaign = CampaignStore();

  function setupHandlers() {
    const clientId = localStorage.getItem('noctaris-client-id') ?? '';

    realtime.setHandlers({
      onMapPinCreated: (stageId, pin, originClientId) => {
        if (originClientId === clientId) return;
        pinStore.addPin(stageId, pin);
      },
      onMapPinUpdated: (stageId, pin, originClientId) => {
        if (originClientId === clientId) return;
        pinStore.updatePin(stageId, pin);
      },
      onMapPinDeleted: (stageId, pinId, originClientId) => {
        if (originClientId === clientId) return;
        pinStore.removePin(stageId, pinId);
      },
      onMapPinVisibilityChanged: (stageId, pinId, isVisible, originClientId) => {
        if (originClientId === clientId) return;
        pinStore.updatePinVisibility(stageId, pinId, isVisible);
      },
      onJournalEntryCreated: (_campaignId, entry, originClientId) => {
        if (originClientId === clientId) return;
        journalStore.addEntry(entry);
      },
      onJournalEntryUpdated: (_campaignId, entry, originClientId) => {
        if (originClientId === clientId) return;
        journalStore.replaceEntry(entry);
      },
      onJournalEntryDeleted: (_campaignId, entryId, originClientId) => {
        if (originClientId === clientId) return;
        journalStore.removeEntry(entryId);
      },
      onConditionAdded: (stageId, tokenId, condition, originClientId) => {
        if (originClientId === clientId) return;
        tokenStore.addTokenCondition(stageId, tokenId, condition);
      },
      onConditionRemoved: (stageId, tokenId, conditionId, originClientId) => {
        if (originClientId === clientId) return;
        tokenStore.removeTokenCondition(stageId, tokenId, conditionId);
      },
      onPingReceived: (stageId, x, y, senderName, senderId) => {
        if (map.currentStage?.id !== stageId) return;
        spawnPing(x, y, senderName, senderId);
      },
      onRulerUpdated: (stageId, senderId, senderName, senderColor, fromX, fromY, toX, toY) => {
        if (senderId === session.getUser()?.id) return;
        if (map.currentStage?.id !== stageId) return;
        setRemoteRuler(senderId, senderName, senderColor, fromX, fromY, toX, toY);
      },
      onDrawingReceived: (stageId, senderId, senderColor, points) => {
        if (senderId === session.getUser()?.id) return;
        if (map.currentStage?.id !== stageId) return;
        spawnRemoteStroke(senderId, senderColor, points);
      },
      onStageActivated: (_campaignId, stage) => {
        const targetMap = map.maps.find((m) => m.stages?.some((s) => s.id === stage.id));
        if (!targetMap) return;
        // $patch batches all three changes into one reactive update so the
        // currentStage?.id watcher fires exactly once with the correct stage
        map.$patch({
          currentMapId: targetMap.id,
          currentStageLevel: stage.level ?? 0,
          activatedStageId: stage.id,
        });
      },
      onTokenMovedToStage: (_campaignId, sourceStageId, targetStageId, token) => {
        tokenStore.moveTokenToStage(sourceStageId, targetStageId, token);
        if (token.id === tokenStore.selected.tokenId) {
          const targetMap = map.maps.find((m) => m.stages?.some((s) => s.id === targetStageId));
          const targetStage = targetMap?.stages?.find((s) => s.id === targetStageId);
          if (targetMap && targetStage) {
            if (map.currentMapId !== targetMap.id) map.setCurrentMap(targetMap.id);
            map.currentStageLevel = targetStage.level ?? 0;
          }
        }
      },
      onInventoryItemAdded: (_campaignId, characterId, item, originClientId) => {
        if (originClientId === clientId) return;
        inventoryStore.realtimeItemAdded(characterId, item);
      },
      onInventoryItemUpdated: (_campaignId, characterId, item, originClientId) => {
        if (originClientId === clientId) return;
        inventoryStore.realtimeItemUpdated(characterId, item);
      },
      onInventoryItemRemoved: (_campaignId, characterId, itemId, originClientId) => {
        if (originClientId === clientId) return;
        inventoryStore.realtimeItemRemoved(characterId, itemId);
      },
      onInventoryItemGiven: (_campaignId, fromCharacterId, toCharacterId, item, originClientId) => {
        if (originClientId === clientId) return;
        inventoryStore.realtimeItemGiven(fromCharacterId, toCharacterId, item);
      },
      onFogReset: (stageId: string) => {
        if (stageId === map.currentStage?.id) {
          pixiStageRef.value?.resetFog();
        }
      },
      onConnectedUsersSnapshot: (_campaignId, userIds) => {
        campaign.setConnectedUsers(userIds);
      },
      onUserConnected: (_campaignId, userId) => {
        campaign.userConnected(userId);
      },
      onUserDisconnected: (_campaignId, userId) => {
        campaign.userDisconnected(userId);
      },
      onPlayerSpeaking: (_stageId, userId, tokenId) => {
        onSpeakingChanged(userId, tokenId, true);
      },
      onPlayerStoppedSpeaking: (_stageId, userId) => {
        onSpeakingChanged(userId, '', false);
      },
    });
  }

  return { setupHandlers };
}
