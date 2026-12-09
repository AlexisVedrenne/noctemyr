import { defineStore } from 'pinia';
import { ref } from 'vue';
import { api } from 'src/boot/axios';
import type { WallDto } from 'src/interfaces/api/map/wallDto';
import type { WallType } from 'src/interfaces/api/map/wallDto';
import notify from 'src/plugin/notify';
import { apiErrorMessage } from 'src/plugin/apiError';

export const WallStore = defineStore('wall', () => {
  const wallsByStage = ref<Record<string, WallDto[]>>({});
  // Increments only on door/lock state changes (not geometry). Used by PixiStage to skip
  // expensive exploration-mask rebuild when only isOpen/isDoorLocked flipped.
  const doorStateVersion = ref(0);

  /** A change was refused: say why, then reload the stage's walls (undoes optimistic changes). */
  async function failed(stageId: string, error: unknown): Promise<void> {
    notify.errorNotify(apiErrorMessage(error));
    try {
      await fetchByStage(stageId);
    } catch { /* still unreachable: the next snapshot will fix it */ }
  }

  async function save(stageId: string, wallId: string, body: WallDto): Promise<boolean> {
    try {
      await api.put<WallDto>(`/map/stage/${stageId}/walls/${wallId}`, body);
      return true;
    } catch (error) {
      await failed(stageId, error);
      return false;
    }
  }

  async function fetchByStage(stageId: string): Promise<void> {
    const { data } = await api.get<WallDto[]>(`/map/stage/${stageId}/walls`);
    wallsByStage.value[stageId] = data;
  }

  /** Returns the new wall, or null when the server refused (message shown). */
  async function createWall(
    stageId: string,
    dto: { x1: number; y1: number; x2: number; y2: number; type: WallType; isDoorOpen: boolean; isDoorLocked?: boolean; soundPreset?: string | null },
  ): Promise<WallDto | null> {
    try {
      const { data } = await api.post<WallDto>(`/map/stage/${stageId}/walls`, dto);
      const existing = wallsByStage.value[stageId] ?? [];
      if (!existing.find((w) => w.id === data.id)) {
        wallsByStage.value[stageId] = [...existing, data];
      }
      return data;
    } catch (error) {
      await failed(stageId, error);
      return null;
    }
  }

  async function updateWall(
    stageId: string,
    wallId: string,
    dto: { x1: number; y1: number; x2: number; y2: number; type?: WallType; isDoorOpen?: boolean },
  ): Promise<boolean> {
    const existing = wallsByStage.value[stageId]?.find((w) => w.id === wallId);
    if (!existing) return false;
    return save(stageId, wallId, { ...existing, ...dto });
  }

  async function toggleDoor(stageId: string, wallId: string): Promise<boolean> {
    const wall = wallsByStage.value[stageId]?.find((w) => w.id === wallId);
    if (!wall) return false;
    const updated = { ...wall, isDoorOpen: !wall.isDoorOpen };
    wallsByStage.value[stageId] = (wallsByStage.value[stageId] ?? []).map((w) => (w.id === wallId ? updated : w));
    doorStateVersion.value++;
    return save(stageId, wallId, updated);
  }

  async function toggleLock(stageId: string, wallId: string): Promise<boolean> {
    const wall = wallsByStage.value[stageId]?.find((w) => w.id === wallId);
    if (!wall) return false;
    const updated = { ...wall, isDoorLocked: !wall.isDoorLocked };
    wallsByStage.value[stageId] = (wallsByStage.value[stageId] ?? []).map((w) => (w.id === wallId ? updated : w));
    doorStateVersion.value++;
    return save(stageId, wallId, updated);
  }

  function updateWallLocal(
    stageId: string,
    wallId: string,
    dto: { x1: number; y1: number; x2: number; y2: number },
  ): void {
    if (!wallsByStage.value[stageId]) return;
    wallsByStage.value[stageId] = wallsByStage.value[stageId].map((w) =>
      w.id === wallId ? { ...w, ...dto } : w,
    );
  }

  async function updateWallSound(stageId: string, wallId: string, soundPreset: string | null): Promise<boolean> {
    const wall = wallsByStage.value[stageId]?.find((w) => w.id === wallId);
    if (!wall) return false;
    const updated = { ...wall, soundPreset: soundPreset ?? null };
    wallsByStage.value[stageId] = (wallsByStage.value[stageId] ?? []).map((w) => (w.id === wallId ? updated : w));
    return save(stageId, wallId, updated);
  }

  /** Returns false when the server refused (message shown, wall kept). */
  async function deleteWall(stageId: string, wallId: string): Promise<boolean> {
    try {
      await api.delete(`/map/stage/${stageId}/walls/${wallId}`);
    } catch (error) {
      await failed(stageId, error);
      return false;
    }
    if (wallsByStage.value[stageId]) {
      wallsByStage.value[stageId] = wallsByStage.value[stageId].filter((w) => w.id !== wallId);
    }
    return true;
  }

  function onWallCreated(stageId: string, wall: WallDto): void {
    const existing = wallsByStage.value[stageId] ?? [];
    if (!existing.find((w) => w.id === wall.id)) {
      wallsByStage.value[stageId] = [...existing, wall];
    }
  }

  function onWallDeleted(stageId: string, wallId: string): void {
    if (wallsByStage.value[stageId]) {
      wallsByStage.value[stageId] = wallsByStage.value[stageId].filter((w) => w.id !== wallId);
    }
  }

  function getByStage(stageId: string): WallDto[] {
    return wallsByStage.value[stageId] ?? [];
  }

  function setByStage(stageId: string, walls: WallDto[]): void {
    wallsByStage.value[stageId] = walls;
  }

  function reset(): void {
    wallsByStage.value = {};
  }

  function onWallUpdated(stageId: string, wall: WallDto): void {
    if (!wallsByStage.value[stageId]) return;
    const old = wallsByStage.value[stageId].find((w) => w.id === wall.id);
    if (old && old.x1 === wall.x1 && old.y1 === wall.y1 && old.x2 === wall.x2 && old.y2 === wall.y2) {
      doorStateVersion.value++;
    }
    wallsByStage.value[stageId] = wallsByStage.value[stageId].map((w) =>
      w.id === wall.id ? wall : w,
    );
  }

  return {
    wallsByStage,
    doorStateVersion,
    fetchByStage,
    createWall,
    updateWall,
    updateWallLocal,
    updateWallSound,
    toggleDoor,
    toggleLock,
    deleteWall,
    onWallCreated,
    onWallUpdated,
    onWallDeleted,
    getByStage,
    setByStage,
    reset,
  };
});
