import { computed, watch, type ComputedRef } from 'vue';
import { CampaignStore } from 'src/stores/campaign';
import { useCollapsedFolders } from 'src/composables/ui/useCollapsedFolders';
import type { LevelGroup } from './usePinGroups';

export const levelKey = (stageId: string) => `level:${stageId}`;

/** Closed levels and folders, remembered on this device (per campaign), like the Actors panel. */
export function usePinFolding(allGroups: ComputedRef<LevelGroup[]>, showLevelHeads: ComputedRef<boolean>) {
  const campaignStore = CampaignStore();
  const { collapsed, prune } = useCollapsedFolders(() => campaignStore.currentCampaignId, 'pin');
  const collapsibleKeys = computed(() => allGroups.value.flatMap((g) => [
    ...(showLevelHeads.value ? [levelKey(g.stageId)] : []),
    ...g.folders.filter((f) => f.folder).map((f) => f.key),
  ]));
  watch(collapsibleKeys, (keys) => { if (keys.length) prune(keys); });
  function toggle(key: string) {
    const next = new Set(collapsed.value);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    collapsed.value = next;
  }
  const allCollapsed = computed(() => collapsibleKeys.value.length > 0 && collapsibleKeys.value.every((k) => collapsed.value.has(k)));
  function toggleAll() {
    collapsed.value = allCollapsed.value ? new Set() : new Set(collapsibleKeys.value);
  }

  return { collapsed, collapsibleKeys, allCollapsed, toggle, toggleAll };
}
