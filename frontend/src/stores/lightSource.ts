import { defineStore } from 'pinia';
import { ref } from 'vue';
import { api } from 'src/boot/axios';
import type { LightSourceDto } from 'src/interfaces/api/map/lightSourceDto';

export const LightSourceStore = defineStore('lightSource', () => {
  const lightsByStage = ref<Record<string, LightSourceDto[]>>({});

  async function fetchByStage(stageId: string): Promise<void> {
    const { data } = await api.get<LightSourceDto[]>(`/map/stage/${stageId}/lights`);
    lightsByStage.value[stageId] = data;
  }

  async function createLight(stageId: string, dto: Omit<LightSourceDto, 'id' | 'mapStageId'>): Promise<LightSourceDto> {
    const { data } = await api.post<LightSourceDto>(`/map/stage/${stageId}/lights`, dto);
    const existing = lightsByStage.value[stageId] ?? [];
    if (!existing.find((l) => l.id === data.id)) {
      lightsByStage.value[stageId] = [...existing, data];
    }
    return data;
  }

  async function updateLight(stageId: string, lightId: string, dto: Partial<LightSourceDto>): Promise<void> {
    const existing = lightsByStage.value[stageId]?.find((l) => l.id === lightId);
    if (!existing) return;
    const payload = { ...existing, ...dto };
    const { data } = await api.put<LightSourceDto>(`/map/stage/${stageId}/lights/${lightId}`, payload);
    lightsByStage.value[stageId] = (lightsByStage.value[stageId] ?? []).map((l) =>
      l.id === lightId ? data : l,
    );
  }

  async function deleteLight(stageId: string, lightId: string): Promise<void> {
    await api.delete(`/map/stage/${stageId}/lights/${lightId}`);
    if (lightsByStage.value[stageId]) {
      lightsByStage.value[stageId] = lightsByStage.value[stageId].filter((l) => l.id !== lightId);
    }
  }

  /** Animations of many lights of a map in one request. Returns how many changed. */
  async function setAnimations(
    mapId: string,
    items: { lightId: string; animation: LightSourceDto['animation']; animationSpeed: number; animationIntensity: number }[],
  ): Promise<number> {
    const { data } = await api.put<LightSourceDto[]>(`/map/${mapId}/lights/animations`, { items });
    // Our own SignalR echo is filtered: patch the levels already loaded.
    for (const light of data) onLightUpdated(light.mapStageId, light);
    return data.length;
  }

  function onLightCreated(stageId: string, light: LightSourceDto): void {
    const existing = lightsByStage.value[stageId] ?? [];
    if (!existing.find((l) => l.id === light.id)) {
      lightsByStage.value[stageId] = [...existing, light];
    }
  }

  function onLightUpdated(stageId: string, light: LightSourceDto): void {
    if (!lightsByStage.value[stageId]) return;
    lightsByStage.value[stageId] = lightsByStage.value[stageId].map((l) =>
      l.id === light.id ? light : l,
    );
  }

  function onLightDeleted(stageId: string, lightId: string): void {
    if (lightsByStage.value[stageId]) {
      lightsByStage.value[stageId] = lightsByStage.value[stageId].filter((l) => l.id !== lightId);
    }
  }

  function getByStage(stageId: string): LightSourceDto[] {
    return lightsByStage.value[stageId] ?? [];
  }

  function setByStage(stageId: string, lights: LightSourceDto[]): void {
    lightsByStage.value[stageId] = lights;
  }

  function reset(): void {
    lightsByStage.value = {};
  }

  return {
    lightsByStage,
    fetchByStage,
    createLight,
    updateLight,
    deleteLight,
    setAnimations,
    onLightCreated,
    onLightUpdated,
    onLightDeleted,
    getByStage,
    setByStage,
    reset,
  };
});
