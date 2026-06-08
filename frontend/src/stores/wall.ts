import { defineStore } from 'pinia';
import { ref } from 'vue';
import { api } from 'src/boot/axios';
import type { WallDto } from 'src/interfaces/api/map/wallDto';
import type { WallType } from 'src/interfaces/api/map/wallDto';

export const WallStore = defineStore('wall', () => {
  const wallsByStage = ref<Record<string, WallDto[]>>({});
  // Increments only on door/lock state changes (not geometry). Used by PixiStage to skip
  // expensive exploration-mask rebuild when only isOpen/isDoorLocked flipped.
  const doorStateVersion = ref(0);

  async function fetchByStage(stageId: string): Promise<void> {
    const { data } = await api.get<WallDto[]>(`/map/stage/${stageId}/walls`);
    wallsByStage.value[stageId] = data;
  }

  async function createWall(
    stageId: string,
    dto: { x1: number; y1: number; x2: number; y2: number; type: WallType; isDoorOpen: boolean; soundPreset?: string | null },
  ): Promise<WallDto> {
    const { data } = await api.post<WallDto>(`/map/stage/${stageId}/walls`, dto);
    const existing = wallsByStage.value[stageId] ?? [];
    if (!existing.find((w) => w.id === data.id)) {
      wallsByStage.value[stageId] = [...existing, data];
    }
    return data;
  }

  async function updateWall(
    stageId: string,
    wallId: string,
    dto: { x1: number; y1: number; x2: number; y2: number; type?: WallType; isDoorOpen?: boolean },
  ): Promise<void> {
    const existing = wallsByStage.value[stageId]?.find((w) => w.id === wallId);
    if (!existing) return;
    const payload = { ...existing, ...dto };
    await api.put<WallDto>(`/map/stage/${stageId}/walls/${wallId}`, payload);
    // Store already reflects local update; backend confirms
  }

  async function toggleDoor(stageId: string, wallId: string): Promise<void> {
    const wall = wallsByStage.value[stageId]?.find((w) => w.id === wallId);
    if (!wall) return;
    const updated = { ...wall, isDoorOpen: !wall.isDoorOpen };
    wallsByStage.value[stageId] = wallsByStage.value[stageId] = (
      wallsByStage.value[stageId] ?? []
    ).map((w) => (w.id === wallId ? updated : w));
    doorStateVersion.value++;
    await api.put<WallDto>(`/map/stage/${stageId}/walls/${wallId}`, updated);
  }

  async function toggleLock(stageId: string, wallId: string): Promise<void> {
    const wall = wallsByStage.value[stageId]?.find((w) => w.id === wallId);
    if (!wall) return;
    const updated = { ...wall, isDoorLocked: !wall.isDoorLocked };
    wallsByStage.value[stageId] = wallsByStage.value[stageId] = (
      wallsByStage.value[stageId] ?? []
    ).map((w) => (w.id === wallId ? updated : w));
    doorStateVersion.value++;
    await api.put<WallDto>(`/map/stage/${stageId}/walls/${wallId}`, updated);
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

  async function updateWallSound(stageId: string, wallId: string, soundPreset: string | null): Promise<void> {
    const wall = wallsByStage.value[stageId]?.find((w) => w.id === wallId);
    if (!wall) return;
    const updated = { ...wall, soundPreset: soundPreset ?? null };
    wallsByStage.value[stageId] = (wallsByStage.value[stageId] ?? []).map((w) =>
      w.id === wallId ? updated : w,
    );
    await api.put<WallDto>(`/map/stage/${stageId}/walls/${wallId}`, updated);
  }

  async function deleteWall(stageId: string, wallId: string): Promise<void> {
    await api.delete(`/map/stage/${stageId}/walls/${wallId}`);
    if (wallsByStage.value[stageId]) {
      wallsByStage.value[stageId] = wallsByStage.value[stageId].filter((w) => w.id !== wallId);
    }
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
