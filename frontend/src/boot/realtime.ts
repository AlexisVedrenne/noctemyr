import { boot } from 'quasar/wrappers';
import { getCurrentScope, onScopeDispose, ref } from 'vue';
import * as signalR from '@microsoft/signalr';
import type { HubConnection } from '@microsoft/signalr';
import { api } from 'src/boot/axios';
import session from 'src/plugin/localStorage';
import clientId from 'src/plugin/clientId';
import notify from 'src/plugin/notify';
import { t } from 'src/plugin/i18n';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import type { MapDto } from 'src/interfaces/api/map/mapDto';
import type { MapStageDto } from 'src/interfaces/api/map/mapStageDto';
import type { CharacterDto } from 'src/interfaces/api/world/characterDto';
import type { ChatMessageDto } from 'src/interfaces/api/world/chatMessageDto';
import type { JournalEntryDto } from 'src/interfaces/api/world/journalEntryDto';
import type { CharacterNoteDto } from 'src/interfaces/api/character/characterNoteDto';
import type { MapPinDto } from 'src/interfaces/api/map/mapPinDto';
import type { CombatSessionDto } from 'src/interfaces/api/combat/combatSessionDto';
import type { CombatParticipantDto } from 'src/interfaces/api/combat/combatParticipantDto';
import type { TokenConditionDto } from 'src/interfaces/api/map/tokenConditionDto';
import type { ConditionDefinitionDto } from 'src/interfaces/api/map/conditionDefinitionDto';

/** Ping kinds: plain, alert (red), focus (GM: every screen centres on it). */
export type PingKind = 'ping' | 'alert' | 'focus';
import type { InventoryItemDto } from 'src/interfaces/api/inventory/inventoryItemDto';
import type { WallDto } from 'src/interfaces/api/map/wallDto';
import type { RoofDto } from 'src/interfaces/api/map/roofDto';
import type { LightSourceDto } from 'src/interfaces/api/map/lightSourceDto';
import type { PlaylistTrackDto } from 'src/interfaces/api/playlist/playlistDto';
import type { StageSnapshotPayload } from 'src/interfaces/api/map/stageSnapshotPayload';
import type { TokenUpdatedPayload } from 'src/interfaces/api/map/tokenUpdatedPayload';

type Handlers = {
  onTokenCreated?: (stageId: string, token: TokenDto, originClientId: string) => void;
  onTokenUpdated?: (stageId: string, payload: TokenUpdatedPayload, originClientId: string) => void;
  onTokenDeleted?: (stageId: string, tokenId: string, originClientId: string) => void;
  onCharacterCreated?: (
    campaignId: string,
    character: CharacterDto,
    originClientId: string,
  ) => void;
  onCharacterUpdated?: (
    campaignId: string,
    character: CharacterDto,
    originClientId: string,
  ) => void;
  onCharacterDeleted?: (campaignId: string, characterId: string, originClientId: string) => void;
  // Map / Stage events
  onMapCreated?: (campaignId: string, map: MapDto, originClientId: string) => void;
  onMapUpdated?: (campaignId: string, map: MapDto, originClientId: string) => void;
  onMapDeleted?: (campaignId: string, mapId: string, originClientId: string) => void;
  onStageCreated?: (campaignId: string, mapId: string, stage: MapStageDto, originClientId: string) => void;
  onStageUpdated?: (stageId: string, stage: MapStageDto, originClientId: string) => void; // stage group
  onStageDeleted?: (campaignId: string, mapId: string, stageId: string, originClientId: string) => void;
  onStageActivated?: (campaignId: string, stage: MapStageDto, originClientId: string) => void;
  onTokenMovedToStage?: (campaignId: string, sourceStageId: string, targetStageId: string, token: TokenDto, originClientId: string) => void;
  onMessageCreated?: (campaignId: string, message: ChatMessageDto, originClientId: string) => void;
  onMessageDeleted?: (campaignId: string, messageId: string, originClientId: string) => void;
  onCampaignStatusChanged?: (campaignId: string, status: string, originClientId: string) => void;
  onCampaignSettingsChanged?: (campaignId: string, settingsJson: string, originClientId: string) => void;
  /** Settings of the campaign's game system (generic: stats, gauges, dice) changed by the GM. */
  onGameSystemConfigChanged?: (campaignId: string, config: string, originClientId: string) => void;
  /** Members, roles, colours or pronouns changed: reload the player list. */
  onCampaignPlayersChanged?: (campaignId: string) => void;
  /** This user was removed from the campaign (the server closes the connection next). */
  onCampaignAccessRevoked?: (campaignId: string) => void;
  /** This user's role changed (the server closes the connection next; we reconnect at once). */
  onCampaignRoleChanged?: (campaignId: string) => void;
  onJournalEntryCreated?: (campaignId: string, entry: JournalEntryDto, originClientId: string) => void;
  onJournalEntryUpdated?: (campaignId: string, entry: JournalEntryDto, originClientId: string) => void;
  onJournalEntryDeleted?: (campaignId: string, entryId: string, originClientId: string) => void;
  onCharacterNoteSaved?: (campaignId: string, note: CharacterNoteDto, originClientId: string) => void;
  onCharacterNoteDeleted?: (campaignId: string, characterId: string, noteId: string, originClientId: string) => void;
  onMapPinCreated?: (stageId: string, pin: MapPinDto, originClientId: string) => void;
  onMapPinUpdated?: (stageId: string, pin: MapPinDto, originClientId: string) => void;
  onMapPinDeleted?: (stageId: string, pinId: string, originClientId: string) => void;
  onMapPinVisibilityChanged?: (stageId: string, pinId: string, isVisible: boolean, originClientId: string) => void;
  onFogReset?: (stageId: string) => void;
  // Combat events
  onCombatStarted?: (campaignId: string, session: CombatSessionDto, originClientId: string) => void;
  onCombatEnded?: (campaignId: string, sessionId: string, originClientId: string) => void;
  onCombatParticipantAdded?: (campaignId: string, participant: CombatParticipantDto, originClientId: string) => void;
  onCombatParticipantUpdated?: (campaignId: string, participant: CombatParticipantDto, originClientId: string) => void;
  onCombatParticipantRemoved?: (campaignId: string, participantId: string, originClientId: string) => void;
  onCombatTurnAdvanced?: (campaignId: string, session: CombatSessionDto, originClientId: string) => void;
  onCombatSessionUpdated?: (campaignId: string, session: CombatSessionDto, originClientId: string) => void;
  // Fiche propre d'un token (perso non lié). sheetData null = retour à la fiche du perso.
  onTokenSheetUpdated?: (stageId: string, tokenId: string, sheetData: string | null, originClientId: string) => void;
  // Condition events
  onConditionAdded?: (stageId: string, tokenId: string, condition: TokenConditionDto, originClientId: string) => void;
  onConditionRemoved?: (stageId: string, tokenId: string, conditionId: string, originClientId: string) => void;
  onConditionDefinitionSaved?: (definition: ConditionDefinitionDto) => void;
  onConditionDefinitionDeleted?: (definitionId: string) => void;
  // Ping events
  onPingReceived?: (stageId: string, x: number, y: number, senderName: string, senderId: string, kind: PingKind) => void;
  // Live cursor of another user on the level (x / y null = left the map)
  onCursorMoved?: (stageId: string, userId: string, x: number | null, y: number | null) => void;
  // Inventory events
  onInventoryItemAdded?: (campaignId: string, characterId: string, item: InventoryItemDto, originClientId: string) => void;
  onInventoryItemUpdated?: (campaignId: string, characterId: string, item: InventoryItemDto, originClientId: string) => void;
  onInventoryItemRemoved?: (campaignId: string, characterId: string, itemId: string, originClientId: string) => void;
  onInventoryItemGiven?: (campaignId: string, fromCharacterId: string, toCharacterId: string, item: InventoryItemDto, originClientId: string) => void;
  // Wall events
  onWallCreated?: (stageId: string, wall: WallDto, originClientId: string) => void;
  onWallUpdated?: (stageId: string, wall: WallDto, originClientId: string) => void;
  onWallDeleted?: (stageId: string, wallId: string, originClientId: string) => void;
  // Roof events
  onRoofCreated?: (stageId: string, roof: RoofDto, originClientId: string) => void;
  onRoofUpdated?: (stageId: string, roof: RoofDto, originClientId: string) => void;
  onRoofDeleted?: (stageId: string, roofId: string, originClientId: string) => void;
  // LightSource events
  onLightCreated?: (stageId: string, light: LightSourceDto, originClientId: string) => void;
  onLightUpdated?: (stageId: string, light: LightSourceDto, originClientId: string) => void;
  onLightDeleted?: (stageId: string, lightId: string, originClientId: string) => void;
  onTimeOfDayChanged?: (stageId: string, timeOfDay: number, originClientId: string) => void;
  // Playlist events
  onPlaylistPlay?: (campaignId: string, track: PlaylistTrackDto, loopTrack: boolean, loopPlaylist: boolean, originClientId: string) => void;
  onPlaylistStop?: (campaignId: string, originClientId: string) => void;
  onPlaylistLoopsChanged?: (campaignId: string, loopTrack: boolean, loopPlaylist: boolean, originClientId: string) => void;
  // Ruler (ephemeral)
  onRulerUpdated?: (stageId: string, senderId: string, senderName: string, senderColor: string, fromX: number | null, fromY: number | null, toX: number | null, toY: number | null) => void;
  // Drawing (ephemeral)
  onDrawingReceived?: (stageId: string, senderId: string, senderColor: string, points: number[]) => void;
  // Snapshot
  onStageSnapshot?: (stageId: string, payload: StageSnapshotPayload) => void;
  // Presence
  onUserConnected?: (campaignId: string, userId: string) => void;
  onUserDisconnected?: (campaignId: string, userId: string) => void;
  onConnectedUsersSnapshot?: (campaignId: string, userIds: string[]) => void;
  // Speaking
  onPlayerSpeaking?: (stageId: string, userId: string, tokenId: string, level: number) => void;
  onPlayerStoppedSpeaking?: (stageId: string, userId: string) => void;
};

export type RealtimeStatus = 'idle' | 'connected' | 'reconnecting' | 'disconnected';
/** Automatic reconnection delays; past the last one, a try every 15 s. */
const RETRY_DELAYS = [0, 2000, 5000, 10000];

// Internal storage type: handlers are typed through Handlers at the API boundary (setHandlers / emit).
type AnyHandler = (...args: unknown[]) => void;

class RealtimeClient {
  private connection: HubConnection | null = null;
  // Several subscribers per event (no more "last handler wins"). See setHandlers().
  private listeners = new Map<keyof Handlers, Set<AnyHandler>>();
  private desiredStages = new Set<string>();
  private desiredCampaigns = new Set<string>();

  /**
   * Connection state shown by the game page: 'idle' before the first start, then
   * 'connected', 'reconnecting' (automatic retries) or 'disconnected' (waiting for the next try).
   */
  readonly status = ref<RealtimeStatus>('idle');
  /**
   * Incremented each time the connection comes back after a loss (or after a failed first start):
   * events sent meanwhile are lost, so pages reload what they show.
   */
  readonly resyncs = ref(0);
  private reconnectAtOnce = false;
  private needsResync = false;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;

  async start() {
    if (this.connection) {
      // A failed or closed connection is started again (never left dead until a reload).
      await this.connect();
      return;
    }
    const token = session.getToken();
    const base = api.defaults.baseURL?.replace(/\/?$/, '') || '';
    // console.debug('[Realtime] init', { base });
    this.connection = new signalR.HubConnectionBuilder()
      .withUrl(
        `${base}/hubs/game?access_token=${encodeURIComponent(token || '')}&clientId=${encodeURIComponent(clientId)}`,
      )
      // Never give up: after the first quick tries, keep trying every 15 s.
      .withAutomaticReconnect({ nextRetryDelayInMilliseconds: (ctx) => RETRY_DELAYS[ctx.previousRetryCount] ?? 15000 })
      .build();

    this.connection.onreconnecting((err) => {
      console.warn('[Realtime] reconnecting', err);
      this.needsResync = true;
      this.status.value = 'reconnecting';
    });
    this.connection.onreconnected((connectionId) => {
      console.info('[Realtime] reconnected', connectionId);
      void this.afterConnected();
    });
    this.connection.onclose((err) => {
      console.warn('[Realtime] closed', err);
      if (!this.connection) return; // stopped on purpose (account disabled)
      this.needsResync = true;
      this.status.value = 'disconnected';
      // Closed by the server after a role change: rejoin now with the new role.
      if (this.reconnectAtOnce) {
        this.reconnectAtOnce = false;
        setTimeout(() => { this.connect().catch(() => { /* next try already scheduled */ }); }, 500);
        return;
      }
      this.scheduleRetry();
    });

    // Account disabled or deleted by an administrator: sign out now (the server closes the socket next).
    this.connection.on('AccountDisabled', () => {
      const conn = this.connection;
      this.connection = null;
      if (this.retryTimer) clearTimeout(this.retryTimer);
      this.status.value = 'idle';
      void conn?.stop();
      session.destroySession();
      notify.warningNotify(t('notify.api.accountDisabled'));
      window.location.hash = '#/login';
    });

    this.connection.on(
      'TokenCreated',
      (stageId: string, token: TokenDto, originClientId: string) => {
        // // console.debug('[Realtime] TokenCreated', { stageId, token, originClientId });
        this.emit('onTokenCreated', stageId, token, originClientId);
      },
    );
    this.connection.on(
      'TokenUpdated',
      (stageId: string, payload: TokenUpdatedPayload, originClientId: string) => {
        // // console.debug('[Realtime] TokenUpdated', { stageId, payload, originClientId });
        this.emit('onTokenUpdated', stageId, payload, originClientId);
      },
    );
    this.connection.on(
      'TokenDeleted',
      (stageId: string, tokenId: string, originClientId: string) => {
        // // console.debug('[Realtime] TokenDeleted', { stageId, tokenId, originClientId });
        this.emit('onTokenDeleted', stageId, tokenId, originClientId);
      },
    );

    this.connection.on(
      'CharacterCreated',
      (campaignId: string, character: CharacterDto, originClientId: string) => {
        // // console.debug('[Realtime] CharacterCreated', { campaignId, character, originClientId });
        this.emit('onCharacterCreated', campaignId, character, originClientId);
      },
    );
    this.connection.on(
      'CharacterUpdated',
      (campaignId: string, character: CharacterDto, originClientId: string) => {
        // console.debug('[Realtime] CharacterUpdated', { campaignId, character, originClientId });
        this.emit('onCharacterUpdated', campaignId, character, originClientId);
      },
    );
    this.connection.on(
      'CharacterDeleted',
      (campaignId: string, characterId: string, originClientId: string) => {
        // console.debug('[Realtime] CharacterDeleted', { campaignId, characterId, originClientId });
        this.emit('onCharacterDeleted', campaignId, characterId, originClientId);
      },
    );

    // Map / Stage events
    this.connection.on(
      'MapCreated',
      (campaignId: string, map: MapDto, originClientId: string) => {
        // console.debug('[Realtime] MapCreated', { campaignId, map, originClientId });
        this.emit('onMapCreated', campaignId, map, originClientId);
      },
    );
    this.connection.on(
      'MapUpdated',
      (campaignId: string, map: MapDto, originClientId: string) => {
        // console.debug('[Realtime] MapUpdated', { campaignId, map, originClientId });
        this.emit('onMapUpdated', campaignId, map, originClientId);
      },
    );
    this.connection.on(
      'MapDeleted',
      (campaignId: string, mapId: string, originClientId: string) => {
        // console.debug('[Realtime] MapDeleted', { campaignId, mapId, originClientId });
        this.emit('onMapDeleted', campaignId, mapId, originClientId);
      },
    );
    this.connection.on(
      'StageCreated',
      (campaignId: string, mapId: string, stage: MapStageDto, originClientId: string) => {
        // console.debug('[Realtime] StageCreated', { campaignId, mapId, stage, originClientId });
        this.emit('onStageCreated', campaignId, mapId, stage, originClientId);
      },
    );
    this.connection.on(
      'StageUpdated',
      (stageId: string, stage: MapStageDto, originClientId: string) => {
        // console.debug('[Realtime] StageUpdated', { stageId, stage, originClientId });
        this.emit('onStageUpdated', stageId, stage, originClientId);
      },
    );
    this.connection.on(
      'StageDeleted',
      (campaignId: string, mapId: string, stageId: string, originClientId: string) => {
        // console.debug('[Realtime] StageDeleted', { campaignId, mapId, stageId, originClientId });
        this.emit('onStageDeleted', campaignId, mapId, stageId, originClientId);
      },
    );
    this.connection.on(
      'StageActivated',
      (campaignId: string, stage: MapStageDto, originClientId: string) => {
        // console.debug('[Realtime] StageActivated', { campaignId, stage, originClientId });
        this.emit('onStageActivated', campaignId, stage, originClientId);
      },
    );
    this.connection.on(
      'TokenMovedToStage',
      (campaignId: string, sourceStageId: string, targetStageId: string, token: TokenDto, originClientId: string) => {
        // console.debug('[Realtime] TokenMovedToStage', { campaignId, sourceStageId, targetStageId, token, originClientId });
        this.emit('onTokenMovedToStage', campaignId, sourceStageId, targetStageId, token, originClientId);
      },
    );

    this.connection.on(
      'MessageCreated',
      (campaignId: string, message: ChatMessageDto, originClientId: string) => {
        // console.debug('[Realtime] MessageCreated', { campaignId, message, originClientId });
        this.emit('onMessageCreated', campaignId, message, originClientId);
      },
    );
    this.connection.on(
      'MessageDeleted',
      (campaignId: string, messageId: string, originClientId: string) => {
        // console.debug('[Realtime] MessageDeleted', { campaignId, messageId, originClientId });
        this.emit('onMessageDeleted', campaignId, messageId, originClientId);
      },
    );

    this.connection.on(
      'CampaignStatusChanged',
      (campaignId: string, status: string, originClientId: string) => {
        this.emit('onCampaignStatusChanged', campaignId, status, originClientId);
      },
    );

    this.connection.on(
      'CampaignSettingsChanged',
      (campaignId: string, settingsJson: string, originClientId: string) => {
        this.emit('onCampaignSettingsChanged', campaignId, settingsJson, originClientId);
      },
    );

    this.connection.on(
      'GameSystemConfigChanged',
      (campaignId: string, config: string, originClientId: string) => {
        this.emit('onGameSystemConfigChanged', campaignId, config, originClientId);
      },
    );

    this.connection.on('CampaignPlayersChanged', (campaignId: string) => {
      this.emit('onCampaignPlayersChanged', campaignId);
    });

    this.connection.on('CampaignRoleChanged', (campaignId: string) => {
      this.reconnectAtOnce = true;
      this.emit('onCampaignRoleChanged', campaignId);
    });

    this.connection.on('CampaignAccessRevoked', (campaignId: string) => {
      // Do not rejoin this campaign on reconnection.
      this.desiredCampaigns.delete(campaignId);
      this.emit('onCampaignAccessRevoked', campaignId);
    });

    this.connection.on(
      'JournalEntryCreated',
      (campaignId: string, entry: JournalEntryDto, originClientId: string) => {
        this.emit('onJournalEntryCreated', campaignId, entry, originClientId);
      },
    );
    this.connection.on(
      'JournalEntryUpdated',
      (campaignId: string, entry: JournalEntryDto, originClientId: string) => {
        this.emit('onJournalEntryUpdated', campaignId, entry, originClientId);
      },
    );
    this.connection.on(
      'JournalEntryDeleted',
      (campaignId: string, entryId: string, originClientId: string) => {
        this.emit('onJournalEntryDeleted', campaignId, entryId, originClientId);
      },
    );

    this.connection.on(
      'CharacterNoteSaved',
      (campaignId: string, note: CharacterNoteDto, originClientId: string) => {
        this.emit('onCharacterNoteSaved', campaignId, note, originClientId);
      },
    );
    this.connection.on(
      'CharacterNoteDeleted',
      (campaignId: string, characterId: string, noteId: string, originClientId: string) => {
        this.emit('onCharacterNoteDeleted', campaignId, characterId, noteId, originClientId);
      },
    );

    this.connection.on(
      'MapPinCreated',
      (stageId: string, pin: MapPinDto, originClientId: string) => {
        this.emit('onMapPinCreated', stageId, pin, originClientId);
      },
    );
    this.connection.on(
      'MapPinUpdated',
      (stageId: string, pin: MapPinDto, originClientId: string) => {
        this.emit('onMapPinUpdated', stageId, pin, originClientId);
      },
    );
    this.connection.on(
      'MapPinDeleted',
      (stageId: string, pinId: string, originClientId: string) => {
        this.emit('onMapPinDeleted', stageId, pinId, originClientId);
      },
    );
    this.connection.on(
      'MapPinVisibilityChanged',
      (stageId: string, pinId: string, isVisible: boolean, originClientId: string) => {
        this.emit('onMapPinVisibilityChanged', stageId, pinId, isVisible, originClientId);
      },
    );

    this.connection.on('FogReset', (stageId: string) => {
      // console.debug('[Realtime] FogReset', { stageId });
      this.emit('onFogReset', stageId);
    });

    this.connection.on(
      'CombatStarted',
      (campaignId: string, session: CombatSessionDto, originClientId: string) => {
        // console.debug('[Realtime] CombatStarted', { campaignId, session, originClientId });
        this.emit('onCombatStarted', campaignId, session, originClientId);
      },
    );
    this.connection.on(
      'CombatEnded',
      (campaignId: string, sessionId: string, originClientId: string) => {
        // console.debug('[Realtime] CombatEnded', { campaignId, sessionId, originClientId });
        this.emit('onCombatEnded', campaignId, sessionId, originClientId);
      },
    );
    this.connection.on(
      'CombatParticipantAdded',
      (campaignId: string, participant: CombatParticipantDto, originClientId: string) => {
        // console.debug('[Realtime] CombatParticipantAdded', { campaignId, participant, originClientId });
        this.emit('onCombatParticipantAdded', campaignId, participant, originClientId);
      },
    );
    this.connection.on(
      'CombatParticipantUpdated',
      (campaignId: string, participant: CombatParticipantDto, originClientId: string) => {
        // console.debug('[Realtime] CombatParticipantUpdated', { campaignId, participant, originClientId });
        this.emit('onCombatParticipantUpdated', campaignId, participant, originClientId);
      },
    );
    this.connection.on(
      'CombatParticipantRemoved',
      (campaignId: string, participantId: string, originClientId: string) => {
        // console.debug('[Realtime] CombatParticipantRemoved', { campaignId, participantId, originClientId });
        this.emit('onCombatParticipantRemoved', campaignId, participantId, originClientId);
      },
    );
    this.connection.on(
      'CombatTurnAdvanced',
      (campaignId: string, session: CombatSessionDto, originClientId: string) => {
        // console.debug('[Realtime] CombatTurnAdvanced', { campaignId, session, originClientId });
        this.emit('onCombatTurnAdvanced', campaignId, session, originClientId);
      },
    );
    this.connection.on(
      'CombatSessionUpdated',
      (campaignId: string, session: CombatSessionDto, originClientId: string) => {
        // console.debug('[Realtime] CombatSessionUpdated', { campaignId, session, originClientId });
        this.emit('onCombatSessionUpdated', campaignId, session, originClientId);
      },
    );

    this.connection.on(
      'TokenSheetUpdated',
      (stageId: string, tokenId: string, sheetData: string | null, originClientId: string) => {
        this.emit('onTokenSheetUpdated', stageId, tokenId, sheetData, originClientId);
      },
    );
    this.connection.on(
      'ConditionAdded',
      (stageId: string, tokenId: string, condition: TokenConditionDto, originClientId: string) => {
        // console.debug('[Realtime] ConditionAdded', { stageId, tokenId, condition, originClientId });
        this.emit('onConditionAdded', stageId, tokenId, condition, originClientId);
      },
    );
    this.connection.on(
      'ConditionRemoved',
      (stageId: string, tokenId: string, conditionId: string, originClientId: string) => {
        // console.debug('[Realtime] ConditionRemoved', { stageId, tokenId, conditionId, originClientId });
        this.emit('onConditionRemoved', stageId, tokenId, conditionId, originClientId);
      },
    );
    this.connection.on('ConditionDefinitionSaved', (definition: ConditionDefinitionDto) => {
      this.emit('onConditionDefinitionSaved', definition);
    });
    this.connection.on('ConditionDefinitionDeleted', (definitionId: string) => {
      this.emit('onConditionDefinitionDeleted', definitionId);
    });
    this.connection.on(
      'PingReceived',
      (stageId: string, x: number, y: number, senderName: string, senderId: string, kind: PingKind) => {
        this.emit('onPingReceived', stageId, x, y, senderName, senderId, kind ?? 'ping');
      },
    );
    this.connection.on('CursorMoved', (stageId: string, userId: string, x: number | null, y: number | null) => {
      this.emit('onCursorMoved', stageId, userId, x ?? null, y ?? null);
    });

    this.connection.on(
      'InventoryItemAdded',
      (campaignId: string, characterId: string, item: InventoryItemDto, originClientId: string) => {
        this.emit('onInventoryItemAdded', campaignId, characterId, item, originClientId);
      },
    );
    this.connection.on(
      'InventoryItemUpdated',
      (campaignId: string, characterId: string, item: InventoryItemDto, originClientId: string) => {
        this.emit('onInventoryItemUpdated', campaignId, characterId, item, originClientId);
      },
    );
    this.connection.on(
      'InventoryItemRemoved',
      (campaignId: string, characterId: string, itemId: string, originClientId: string) => {
        this.emit('onInventoryItemRemoved', campaignId, characterId, itemId, originClientId);
      },
    );
    this.connection.on(
      'InventoryItemGiven',
      (campaignId: string, fromCharacterId: string, toCharacterId: string, item: InventoryItemDto, originClientId: string) => {
        this.emit('onInventoryItemGiven', campaignId, fromCharacterId, toCharacterId, item, originClientId);
      },
    );

    this.connection.on(
      'WallCreated',
      (stageId: string, wall: WallDto, originClientId: string) => {
        this.emit('onWallCreated', stageId, wall, originClientId);
      },
    );
    this.connection.on(
      'WallUpdated',
      (stageId: string, wall: WallDto, originClientId: string) => {
        this.emit('onWallUpdated', stageId, wall, originClientId);
      },
    );
    this.connection.on(
      'WallDeleted',
      (stageId: string, wallId: string, originClientId: string) => {
        this.emit('onWallDeleted', stageId, wallId, originClientId);
      },
    );
    this.connection.on('RoofCreated', (stageId: string, roof: RoofDto, originClientId: string) => {
      this.emit('onRoofCreated', stageId, roof, originClientId);
    });
    this.connection.on('RoofUpdated', (stageId: string, roof: RoofDto, originClientId: string) => {
      this.emit('onRoofUpdated', stageId, roof, originClientId);
    });
    this.connection.on('RoofDeleted', (stageId: string, roofId: string, originClientId: string) => {
      this.emit('onRoofDeleted', stageId, roofId, originClientId);
    });

    this.connection.on(
      'LightCreated',
      (stageId: string, light: LightSourceDto, originClientId: string) => {
        this.emit('onLightCreated', stageId, light, originClientId);
      },
    );
    this.connection.on(
      'LightUpdated',
      (stageId: string, light: LightSourceDto, originClientId: string) => {
        this.emit('onLightUpdated', stageId, light, originClientId);
      },
    );
    this.connection.on(
      'LightDeleted',
      (stageId: string, lightId: string, originClientId: string) => {
        this.emit('onLightDeleted', stageId, lightId, originClientId);
      },
    );
    this.connection.on(
      'TimeOfDayChanged',
      (stageId: string, timeOfDay: number, originClientId: string) => {
        this.emit('onTimeOfDayChanged', stageId, timeOfDay, originClientId);
      },
    );
    this.connection.on(
      'PlaylistPlay',
      (campaignId: string, track: PlaylistTrackDto, loopTrack: boolean, loopPlaylist: boolean, originClientId: string) => {
        this.emit('onPlaylistPlay', campaignId, track, loopTrack, loopPlaylist, originClientId);
      },
    );
    this.connection.on(
      'PlaylistStop',
      (campaignId: string, originClientId: string) => {
        this.emit('onPlaylistStop', campaignId, originClientId);
      },
    );
    this.connection.on(
      'PlaylistLoopsChanged',
      (campaignId: string, loopTrack: boolean, loopPlaylist: boolean, originClientId: string) => {
        this.emit('onPlaylistLoopsChanged', campaignId, loopTrack, loopPlaylist, originClientId);
      },
    );

    this.connection.on(
      'RulerUpdated',
      (stageId: string, senderId: string, senderName: string, senderColor: string, fromX: number | null, fromY: number | null, toX: number | null, toY: number | null) => {
        this.emit('onRulerUpdated', stageId, senderId, senderName, senderColor, fromX, fromY, toX, toY);
      },
    );
    this.connection.on(
      'DrawingReceived',
      (stageId: string, senderId: string, senderColor: string, points: number[]) => {
        this.emit('onDrawingReceived', stageId, senderId, senderColor, points);
      },
    );
    this.connection.on(
      'StageSnapshot',
      (stageId: string, payload: StageSnapshotPayload) => {
        this.emit('onStageSnapshot', stageId, payload);
      },
    );
    this.connection.on('UserConnected', (campaignId: string, userId: string) => {
      this.emit('onUserConnected', campaignId, userId);
    });
    this.connection.on('UserDisconnected', (campaignId: string, userId: string) => {
      this.emit('onUserDisconnected', campaignId, userId);
    });
    this.connection.on('ConnectedUsersSnapshot', (campaignId: string, userIds: string[]) => {
      this.emit('onConnectedUsersSnapshot', campaignId, userIds);
    });
    this.connection.on('PlayerSpeaking', (stageId: string, userId: string, tokenId: string, level: number) => {
      this.emit('onPlayerSpeaking', stageId, userId, tokenId, level ?? 2);
    });
    this.connection.on('PlayerStoppedSpeaking', (stageId: string, userId: string) => {
      this.emit('onPlayerStoppedSpeaking', stageId, userId);
    });

    await this.connect();
  }

  /** Starts the connection if it is down. Throws when the server cannot be reached (a retry is scheduled). */
  private async connect() {
    const conn = this.connection;
    if (!conn || conn.state !== signalR.HubConnectionState.Disconnected) return;
    if (this.retryTimer) { clearTimeout(this.retryTimer); this.retryTimer = null; }
    try {
      await conn.start();
    } catch (e) {
      this.needsResync = true;
      this.status.value = 'disconnected';
      this.scheduleRetry();
      throw e;
    }
    console.info('[Realtime] started');
    await this.afterConnected();
  }

  /** Rejoins the groups, then asks pages to reload what they may have missed. */
  private async afterConnected() {
    this.status.value = 'connected';
    await this.flushJoins();
    if (this.needsResync) {
      this.needsResync = false;
      this.resyncs.value++;
    }
  }

  private scheduleRetry() {
    if (this.retryTimer || !this.connection) return;
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      this.connect().catch(() => { /* next try already scheduled */ });
    }, 15000);
  }

  /** "Retry now" from the connection banner. */
  retryNow() {
    this.connect().catch(() => { /* next try already scheduled */ });
  }

  /**
   * Subscribe to server events. Each handler is added next to the others (it does not replace
   * them). Returns a function that removes exactly these handlers.
   * Called synchronously inside a component setup / effect scope, the handlers are removed
   * automatically when that scope is disposed. Called after an `await` (no active scope),
   * keep the returned function and call it on unmount.
   */
  setHandlers(h: Handlers): () => void {
    const added: Array<[keyof Handlers, AnyHandler]> = [];
    for (const key of Object.keys(h) as Array<keyof Handlers>) {
      const fn = h[key] as AnyHandler | undefined;
      if (!fn) continue;
      let set = this.listeners.get(key);
      if (!set) { set = new Set(); this.listeners.set(key, set); }
      set.add(fn);
      added.push([key, fn]);
    }
    let disposed = false;
    const dispose = () => {
      if (disposed) return;
      disposed = true;
      for (const [key, fn] of added) this.listeners.get(key)?.delete(fn);
    };
    if (getCurrentScope()) onScopeDispose(dispose);
    return dispose;
  }

  private emit<K extends keyof Handlers>(key: K, ...args: Parameters<NonNullable<Handlers[K]>>) {
    const set = this.listeners.get(key);
    if (!set) return;
    // Copy: a handler may unsubscribe while we iterate. One failing handler must not stop the others.
    for (const fn of [...set]) {
      try { fn(...(args as unknown[])); } catch (e) { console.error(`[Realtime] handler ${String(key)} failed`, e); }
    }
  }

  async joinStage(stageId: string) {
    // console.debug('[Realtime] joinStage', stageId);
    this.desiredStages.add(stageId);
    if (this.connection && this.connection.state === signalR.HubConnectionState.Connected) {
      try {
        await this.connection.invoke('JoinStage', stageId);
      } catch (e) {
        // Refused by the server (not a member, stage deleted): stop retrying on reconnect.
        this.desiredStages.delete(stageId);
        console.warn('[Realtime] join stage refused', stageId, e);
      }
    }
  }
  async leaveStage(stageId: string) {
    // console.debug('[Realtime] leaveStage', stageId);
    this.desiredStages.delete(stageId);
    if (this.connection && this.connection.state === signalR.HubConnectionState.Connected) {
      await this.connection.invoke('LeaveStage', stageId);
    }
  }

  async joinCampaign(campaignId: string) {
    // console.debug('[Realtime] joinCampaign', campaignId);
    this.desiredCampaigns.add(campaignId);
    if (this.connection && this.connection.state === signalR.HubConnectionState.Connected) {
      try {
        await this.connection.invoke('JoinCampaign', campaignId);
      } catch (e) {
        this.desiredCampaigns.delete(campaignId);
        console.warn('[Realtime] join campaign refused', campaignId, e);
      }
    }
  }
  async leaveCampaign(campaignId: string) {
    // console.debug('[Realtime] leaveCampaign', campaignId);
    this.desiredCampaigns.delete(campaignId);
    if (this.connection && this.connection.state === signalR.HubConnectionState.Connected) {
      await this.connection.invoke('LeaveCampaign', campaignId);
    }
  }

  private async flushJoins() {
    if (!this.connection || this.connection.state !== signalR.HubConnectionState.Connected) return;
    for (const stageId of this.desiredStages) {
      try {
        await this.connection.invoke('JoinStage', stageId);
        // console.debug('[Realtime] (flush) joined', stageId);
      } catch (e) {
        console.warn('[Realtime] (flush) join failed', stageId, e);
      }
    }
    for (const campaignId of this.desiredCampaigns) {
      try {
        await this.connection.invoke('JoinCampaign', campaignId);
        // console.debug('[Realtime] (flush) joined campaign', campaignId);
      } catch (e) {
        console.warn('[Realtime] (flush) join campaign failed', campaignId, e);
      }
    }
  }

  async sendPing(stageId: string, x: number, y: number, kind: PingKind) {
    if (this.connection?.state === signalR.HubConnectionState.Connected) {
      await this.connection.invoke('SendPing', stageId, x, y, kind);
    }
  }

  /** Live cursor (fire and forget: no answer awaited). Null coordinates = the cursor left the map. */
  sendCursor(stageId: string, x: number | null, y: number | null) {
    if (this.connection?.state === signalR.HubConnectionState.Connected) {
      void this.connection.send('SendCursor', stageId, x, y).catch(() => {});
    }
  }

  async sendRuler(stageId: string, fromX: number | null, fromY: number | null, toX: number | null, toY: number | null, senderName: string, senderColor: string) {
    if (this.connection?.state === signalR.HubConnectionState.Connected) {
      await this.connection.invoke('SendRuler', stageId, fromX, fromY, toX, toY, senderName, senderColor);
    }
  }

  async sendDrawing(stageId: string, points: number[], senderColor: string) {
    if (this.connection?.state === signalR.HubConnectionState.Connected) {
      await this.connection.invoke('SendDrawing', stageId, points, senderColor);
    }
  }

  async requestStageSnapshot(stageId: string) {
    if (this.connection?.state === signalR.HubConnectionState.Connected) {
      try {
        await this.connection.invoke('RequestStageSnapshot', stageId);
      } catch (e) {
        console.warn('[Realtime] stage snapshot refused', stageId, e);
      }
    }
  }

  async sendSpeaking(stageId: string, tokenId: string, level: number) {
    if (this.connection?.state === signalR.HubConnectionState.Connected) {
      await this.connection.invoke('SendSpeaking', stageId, tokenId, level);
    }
  }

  async sendStoppedSpeaking(stageId: string) {
    if (this.connection?.state === signalR.HubConnectionState.Connected) {
      await this.connection.invoke('SendStoppedSpeaking', stageId);
    }
  }
}

export const realtime = new RealtimeClient();

// Do not auto-start at app boot to avoid redirect loops when token expires.
// Pages that need realtime should call `await realtime.start()` explicitly (e.g., GamePage).
export default boot(() => {
  // no-op
});
