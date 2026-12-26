import type { Ref } from 'vue';
import { realtime } from 'src/boot/realtime';
import { MapStore } from 'src/stores/map';
import { TokenStore } from 'src/stores/token';
import { MapPinStore } from 'src/stores/mapPin';
import { InventoryStore } from 'src/stores/inventory';
import { CampaignStore } from 'src/stores/campaign';
import { ConditionStore } from 'src/stores/condition';
import session from 'src/plugin/localStorage';
import clientId from 'src/plugin/clientId';
import notify from 'src/plugin/notify';
import { t } from 'src/plugin/i18n';
import type { PixiStageApi } from 'src/composables/map/useTokenInteraction';
import type { PingKind } from 'src/boot/realtime';

export function useGameRealtimeHandlers(
  pixiStageRef: Ref<PixiStageApi | null>,
  receivePing: (x: number, y: number, senderName: string, senderId: string, kind: PingKind) => void,
  setRemoteRuler: (senderId: string, senderName: string, senderColor: string, fromX: number | null, fromY: number | null, toX: number | null, toY: number | null) => void,
  spawnRemoteStroke: (senderId: string, senderColor: string, points: number[]) => void,
  onSpeakingChanged: (userId: string, tokenId: string, speaking: boolean, level?: number) => void,
) {
  const map = MapStore();
  const tokenStore = TokenStore();
  const pinStore = MapPinStore();
  const inventoryStore = InventoryStore();
  const campaign = CampaignStore();
  const conditionStore = ConditionStore();

  // Registered right away, during the page setup: before any join can make the server answer
  // (ConnectedUsersSnapshot arrives as soon as JoinCampaign runs on an open connection), and
  // removed automatically when the page unmounts. Handlers only touch stores / optional refs.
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
    onTokenSheetUpdated: (stageId, tokenId, sheetData, originClientId, publicSheet) => {
      if (originClientId === clientId) return;
      tokenStore.setTokenSheet(stageId, tokenId, sheetData, publicSheet ?? null);
    },
    onConditionAdded: (stageId, tokenId, condition, originClientId) => {
      if (originClientId === clientId) return;
      tokenStore.addTokenCondition(stageId, tokenId, condition);
    },
    onConditionRemoved: (stageId, tokenId, conditionId, originClientId) => {
      if (originClientId === clientId) return;
      tokenStore.removeTokenCondition(stageId, tokenId, conditionId);
    },
    // An administrator edited a condition: new look on the tokens and in the radial menu.
    onConditionDefinitionSaved: (definition) => {
      conditionStore.upsertDefinitionLocal(definition);
      tokenStore.refreshConditionDefinition(definition);
    },
    onConditionDefinitionDeleted: (definitionId) => {
      conditionStore.removeDefinitionLocal(definitionId);
    },
    onPingReceived: (stageId, x, y, senderName, senderId, kind) => {
      // Our own ping is already shown (spawned locally when sent).
      if (senderId === session.getUser()?.id) return;
      if (map.currentStage?.id !== stageId) return;
      receivePing(x, y, senderName, senderId, kind);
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
      // Players are told why their map changed (the GM chose it).
      const isGm = campaign.myRole === 'Owner' || campaign.myRole === 'GameMaster';
      if (!isGm && stage.id !== map.activatedStageId) {
        const where = stage.name && stage.name !== targetMap.name ? `${targetMap.name} › ${stage.name}` : (targetMap.name ?? '');
        notify.infoNotify(t('game.status.movedTo', { name: where }));
      }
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
    // Items carry their character and token: the store files them in the right inventory.
    onInventoryItemAdded: (_campaignId, _characterId, item, originClientId) => {
      if (originClientId === clientId) return;
      inventoryStore.realtimeItemAdded(item);
    },
    onInventoryItemUpdated: (_campaignId, _characterId, item, originClientId) => {
      if (originClientId === clientId) return;
      inventoryStore.realtimeItemUpdated(item);
    },
    onInventoryItemRemoved: (_campaignId, _characterId, itemId, originClientId) => {
      if (originClientId === clientId) return;
      inventoryStore.realtimeItemRemoved(itemId);
    },
    onInventoryItemGiven: (_campaignId, _fromCharacterId, _toCharacterId, item, originClientId) => {
      if (originClientId === clientId) return;
      inventoryStore.realtimeItemGiven(item);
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
    // Speech belongs to a level: a late message of the level we just left is ignored.
    onPlayerSpeaking: (stageId, userId, tokenId, level) => {
      if (map.currentStage?.id !== stageId) return;
      onSpeakingChanged(userId, tokenId, true, level);
    },
    onPlayerStoppedSpeaking: (_stageId, userId) => {
      onSpeakingChanged(userId, '', false);
    },
  });
}
