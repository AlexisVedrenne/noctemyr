import { defineStore } from 'pinia';
import { ref } from 'vue';
import { api } from 'src/boot/axios';
import type { WallDto } from 'src/interfaces/api/map/wallDto';
import type { WallType } from 'src/interfaces/api/map/wallDto';

export const WallStore = defineStore('wall', () => {
  const wallsByStage = ref<Record<string, WallDto[]>>({});

  async function fetchByStage(stageId: string): Promise<void> {
    const { data } = await api.get<WallDto[]>(`/map/stage/${stageId}/walls`);
    wallsByStage.value[stageId] = data;
  }

  async function createWall(
    stageId: string,
    dto: { x1: number; y1: number; x2: number; y2: number; type: WallType; isDoorOpen: boolean },
  ): Promise<WallDto> {
    const { data } = await api.post<WallDto>(`/map/stage/${stageId}/walls`, dto);
    const existing = wallsByStage.value[stageId] ?? [];
    if (!existing.find((w) => w.id === data.id)) {
      wallsByStage.value[stageId] = [...existing, data];
    }
    return data;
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

  function reset(): void {
    wallsByStage.value = {};
  }

  return { wallsByStage, fetchByStage, createWall, deleteWall, onWallCreated, onWallDeleted, getByStage, reset };
});
