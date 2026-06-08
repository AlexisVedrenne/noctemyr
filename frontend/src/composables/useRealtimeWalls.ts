import { realtime } from 'src/boot/realtime';
import { WallStore } from 'src/stores/wall';
import type { WallDto } from 'src/interfaces/api/map/wallDto';

interface RealtimeWallsOpts {
  onDoorToggled?: (wall: WallDto, isOpening: boolean) => void;
}

export function useRealtimeWalls(getStageId: () => string | null, opts?: RealtimeWallsOpts) {
  const wallStore = WallStore();

  const clientKey = 'noctaris-client-id';
  function getClientId(): string {
    let id = localStorage.getItem(clientKey);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(clientKey, id);
    }
    return id;
  }
  const clientId = getClientId();

  function handleWallCreated(stageId: string, wall: WallDto, originClientId: string): void {
    if (originClientId === clientId) return;
    if (getStageId() !== stageId) return;
    wallStore.onWallCreated(stageId, wall);
  }

  function handleWallUpdated(stageId: string, wall: WallDto, originClientId: string): void {
    if (originClientId === clientId) return;
    if (getStageId() !== stageId) return;
    if (opts?.onDoorToggled && (wall.type === 'door' || wall.type === 'window')) {
      const old = wallStore.getByStage(stageId).find((w) => w.id === wall.id);
      if (old && old.isDoorOpen !== wall.isDoorOpen) {
        opts.onDoorToggled(wall, wall.isDoorOpen);
      }
    }
    wallStore.onWallUpdated(stageId, wall);
  }

  function handleWallDeleted(stageId: string, wallId: string, originClientId: string): void {
    if (originClientId === clientId) return;
    if (getStageId() !== stageId) return;
    wallStore.onWallDeleted(stageId, wallId);
  }

  realtime.setHandlers({
    onWallCreated: handleWallCreated,
    onWallUpdated: handleWallUpdated,
    onWallDeleted: handleWallDeleted,
  });

}

