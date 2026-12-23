import type { StageSnapshotPayload } from 'src/interfaces/api/map/stageSnapshotPayload';
import type { ServerEvents } from './serverEvents';

/** Ping kinds: plain, alert (red), focus (GM: every screen centres on it). */
export type PingKind = 'ping' | 'alert' | 'focus';

/** What is never saved: pings, cursors, ruler, drawings, presence, voice; and the state of a level sent on joining it. */
export interface LiveHandlers {
  onPingReceived?: (stageId: string, x: number, y: number, senderName: string, senderId: string, kind: PingKind) => void;
  /** Live cursor of another user on the level (x / y null = left the map). */
  onCursorMoved?: (stageId: string, userId: string, x: number | null, y: number | null) => void;
  onRulerUpdated?: (stageId: string, senderId: string, senderName: string, senderColor: string, fromX: number | null, fromY: number | null, toX: number | null, toY: number | null) => void;
  onDrawingReceived?: (stageId: string, senderId: string, senderColor: string, points: number[]) => void;
  onStageSnapshot?: (stageId: string, payload: StageSnapshotPayload) => void;
  onUserConnected?: (campaignId: string, userId: string) => void;
  onUserDisconnected?: (campaignId: string, userId: string) => void;
  onConnectedUsersSnapshot?: (campaignId: string, userIds: string[]) => void;
  onPlayerSpeaking?: (stageId: string, userId: string, tokenId: string, level: number) => void;
  onPlayerStoppedSpeaking?: (stageId: string, userId: string) => void;
}

export const liveEvents: ServerEvents<LiveHandlers> = {
  PingReceived: (stageId, x, y, senderName, senderId, kind) => [stageId, x, y, senderName, senderId, kind ?? 'ping'],
  CursorMoved: (stageId, userId, x, y) => [stageId, userId, x ?? null, y ?? null],
  RulerUpdated: true,
  DrawingReceived: true,
  StageSnapshot: true,
  UserConnected: true,
  UserDisconnected: true,
  ConnectedUsersSnapshot: true,
  PlayerSpeaking: (stageId, userId, tokenId, level) => [stageId, userId, tokenId, level ?? 2],
  PlayerStoppedSpeaking: true,
};
