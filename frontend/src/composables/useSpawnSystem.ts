import { ref } from 'vue';
import { MapStore } from 'src/stores/map';
import { CampaignStore } from 'src/stores/campaign';
import { EncounterStore } from 'src/stores/encounterTemplate';
import { TokenStore } from 'src/stores/token';
import notify from 'src/plugin/notify';
import { apiErrorMessage } from 'src/plugin/apiError';

export function useSpawnSystem(
  getPan: () => { x: number; y: number },
  getScale: () => number,
  getContainerRef: () => HTMLElement | null,
) {
  const map = MapStore();
  const campaign = CampaignStore();
  const encounterStore = EncounterStore();
  const tokenStore = TokenStore();

  const spawningTemplateId = ref<string | null>(null);
  const draggingSpawn = ref(false);
  const tempSpawnX = ref<number | null>(null);
  const tempSpawnY = ref<number | null>(null);

  function onStartSpawning(templateId: string) {
    spawningTemplateId.value = templateId;
  }

  async function onSpawnClick(e: MouseEvent) {
    if (!spawningTemplateId.value) return;
    const el = e.currentTarget as HTMLElement;
    const rect = el.getBoundingClientRect();
    const pan = getPan();
    const scale = getScale();
    const x = (e.clientX - rect.left - pan.x) / scale;
    const y = (e.clientY - rect.top - pan.y) / scale;
    const stageId = map.currentStage?.id;
    const campaignId = campaign.currentCampaignId;
    if (!stageId || !campaignId) return;
    const templateId = spawningTemplateId.value;
    spawningTemplateId.value = null;
    const spawnedTokens = await encounterStore.spawn(campaignId, templateId, {
      stageId,
      originX: x,
      originY: y,
    });
    for (const token of spawnedTokens) {
      const existing = tokenStore.tokensByStage[stageId] ?? [];
      if (!existing.find((t) => t.id === token.id)) tokenStore.addToken(stageId, token);
    }
  }

  function onSpawnPointerDown(e: PointerEvent) {
    e.stopPropagation();
    const container = getContainerRef();
    if (!container) return;
    draggingSpawn.value = true;
    tempSpawnX.value = map.currentStage?.spawnPointX ?? 0;
    tempSpawnY.value = map.currentStage?.spawnPointY ?? 0;

    const onMove = (me: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const pan = getPan();
      const scale = getScale();
      tempSpawnX.value = (me.clientX - rect.left - pan.x) / scale;
      tempSpawnY.value = (me.clientY - rect.top - pan.y) / scale;
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      draggingSpawn.value = false;
      const stage = map.currentStage;
      if (!stage || tempSpawnX.value === null || tempSpawnY.value === null) {
        tempSpawnX.value = tempSpawnY.value = null;
        return;
      }
      const campaignId = campaign.currentCampaignId;
      if (campaignId) {
        map.saveStageConfig(
          { ...stage, spawnPointX: tempSpawnX.value, spawnPointY: tempSpawnY.value },
          campaignId,
        ).catch((e: unknown) => notify.errorNotify(apiErrorMessage(e)));
      }
      tempSpawnX.value = tempSpawnY.value = null;
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp, { once: true });
  }

  return {
    spawningTemplateId,
    draggingSpawn,
    tempSpawnX,
    tempSpawnY,
    onStartSpawning,
    onSpawnClick,
    onSpawnPointerDown,
  };
}
