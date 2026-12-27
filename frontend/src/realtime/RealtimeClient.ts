import { ref } from 'vue';
import * as signalR from '@microsoft/signalr';
import type { HubConnection } from '@microsoft/signalr';
import { api } from 'src/boot/axios';
import session from 'src/plugin/localStorage';
import { endDemo, isDemoVisit } from 'src/plugin/demoSession';
import clientId from 'src/plugin/clientId';
import notify from 'src/plugin/notify';
import { t } from 'src/plugin/i18n';
import type { Handlers } from './events';
import type { PingKind } from './events/live';
import { HandlerRegistry } from './HandlerRegistry';

export type RealtimeStatus = 'idle' | 'connected' | 'reconnecting' | 'disconnected';
/** Automatic reconnection delays; past the last one, a try every 15 s. */
const RETRY_DELAYS = [0, 2000, 5000, 10000];

/** The SignalR connection: start, reconnection, groups joined, and what the client sends. */
export class RealtimeClient {
  private connection: HubConnection | null = null;
  private readonly handlers = new HandlerRegistry();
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
      if (isDemoVisit()) return endDemo();
      session.destroySession();
      notify.warningNotify(t('notify.api.accountDisabled'));
      window.location.hash = '#/login';
    });

    this.connection.on('CampaignRoleChanged', () => {
      this.reconnectAtOnce = true;
    });
    this.connection.on('CampaignAccessRevoked', (campaignId: string) => {
      // Do not rejoin this campaign on reconnection.
      this.desiredCampaigns.delete(campaignId);
    });

    this.handlers.bind(this.connection);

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

  /** Subscribe to server events; see `HandlerRegistry.add`. Returns a function that removes these handlers. */
  setHandlers(h: Handlers): () => void {
    return this.handlers.add(h);
  }

  async joinStage(stageId: string) {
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
    this.desiredStages.delete(stageId);
    if (this.connection && this.connection.state === signalR.HubConnectionState.Connected) {
      await this.connection.invoke('LeaveStage', stageId);
    }
  }

  async joinCampaign(campaignId: string) {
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
      } catch (e) {
        console.warn('[Realtime] (flush) join failed', stageId, e);
      }
    }
    for (const campaignId of this.desiredCampaigns) {
      try {
        await this.connection.invoke('JoinCampaign', campaignId);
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
