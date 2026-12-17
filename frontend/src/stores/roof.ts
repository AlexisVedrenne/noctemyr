import { defineStore } from 'pinia';
import { ref } from 'vue';
import { api } from 'src/boot/axios';
import type { RoofDto, RoofPoint } from 'src/interfaces/api/map/roofDto';
import notify from 'src/plugin/notify';
import { apiErrorMessage } from 'src/plugin/apiError';

/**
 * Roofs of each level. Every member loads them (their weather is cut under them); only the GM
 * draws them. A refused change says why and reloads the level's roofs (no optimistic state left).
 */
export const RoofStore = defineStore('roof', () => {
  const roofsByStage = ref<Record<string, RoofDto[]>>({});

  const getByStage = (stageId: string | null | undefined): RoofDto[] => (stageId ? roofsByStage.value[stageId] ?? [] : []);

  async function fetchByStage(stageId: string): Promise<void> {
    const { data } = await api.get<RoofDto[]>(`/map/stage/${stageId}/roofs`);
    roofsByStage.value[stageId] = data;
  }

  async function failed(stageId: string, error: unknown): Promise<void> {
    notify.errorNotify(apiErrorMessage(error));
    try {
      await fetchByStage(stageId);
    } catch { /* still unreachable: reloaded on the next level change */ }
  }

  /** The new roof, or null when refused (message shown). */
  async function createRoof(stageId: string, points: RoofPoint[]): Promise<RoofDto | null> {
    try {
      const { data } = await api.post<RoofDto>(`/map/stage/${stageId}/roofs`, { points });
      onRoofCreated(stageId, data);
      return data;
    } catch (error) {
      await failed(stageId, error);
      return null;
    }
  }

  /** Moves the corners at once, then saves; false (and the server's roofs back) when refused. */
  async function updateRoof(stageId: string, roofId: string, points: RoofPoint[]): Promise<boolean> {
    const list = roofsByStage.value[stageId] ?? [];
    roofsByStage.value[stageId] = list.map((r) => (r.id === roofId ? { ...r, points } : r));
    try {
      await api.put<RoofDto>(`/map/stage/${stageId}/roofs/${roofId}`, { points });
      return true;
    } catch (error) {
      await failed(stageId, error);
      return false;
    }
  }

  async function deleteRoof(stageId: string, roofId: string): Promise<boolean> {
    const list = roofsByStage.value[stageId] ?? [];
    roofsByStage.value[stageId] = list.filter((r) => r.id !== roofId);
    try {
      await api.delete(`/map/stage/${stageId}/roofs/${roofId}`);
      return true;
    } catch (error) {
      await failed(stageId, error);
      return false;
    }
  }

  function onRoofCreated(stageId: string, roof: RoofDto): void {
    const list = roofsByStage.value[stageId] ?? [];
    if (!list.some((r) => r.id === roof.id)) roofsByStage.value[stageId] = [...list, roof];
  }
  function onRoofUpdated(stageId: string, roof: RoofDto): void {
    const list = roofsByStage.value[stageId] ?? [];
    roofsByStage.value[stageId] = list.some((r) => r.id === roof.id) ? list.map((r) => (r.id === roof.id ? roof : r)) : [...list, roof];
  }
  function onRoofDeleted(stageId: string, roofId: string): void {
    roofsByStage.value[stageId] = (roofsByStage.value[stageId] ?? []).filter((r) => r.id !== roofId);
  }

  return { roofsByStage, getByStage, fetchByStage, createRoof, updateRoof, deleteRoof, onRoofCreated, onRoofUpdated, onRoofDeleted };
});
