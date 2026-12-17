import { watch } from 'vue';
import { realtime } from 'src/boot/realtime';
import clientId from 'src/plugin/clientId';
import { RoofStore } from 'src/stores/roof';
import type { RoofDto } from 'src/interfaces/api/map/roofDto';

/**
 * Roofs of the level shown: loaded when it changes and after a lost connection, kept up to
 * date by SignalR (other clients' changes; our own are already in the store). Call during setup.
 */
export function useRoofs(getStageId: () => string | null) {
  const roofStore = RoofStore();

  async function load(stageId: string | null): Promise<void> {
    if (!stageId) return;
    try {
      await roofStore.fetchByStage(stageId);
    } catch { /* no roofs this time: the weather falls everywhere until the next load */ }
  }

  watch(getStageId, (id) => { void load(id); }, { immediate: true });
  watch(realtime.resyncs, () => { void load(getStageId()); });

  const mine = (stageId: string, origin: string) => origin === clientId || getStageId() !== stageId;
  realtime.setHandlers({
    onRoofCreated: (stageId: string, roof: RoofDto, origin: string) => { if (!mine(stageId, origin)) roofStore.onRoofCreated(stageId, roof); },
    onRoofUpdated: (stageId: string, roof: RoofDto, origin: string) => { if (!mine(stageId, origin)) roofStore.onRoofUpdated(stageId, roof); },
    onRoofDeleted: (stageId: string, roofId: string, origin: string) => { if (!mine(stageId, origin)) roofStore.onRoofDeleted(stageId, roofId); },
  });
}
