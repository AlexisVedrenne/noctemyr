import { defineStore } from 'pinia';
import { ref } from 'vue';
import { api } from 'src/boot/axios';
import type { QuickActionDto, SaveQuickActionDto } from 'src/interfaces/api/character/quickActionDto';

export const quickActionKey = (characterId: string, campaignId: string) => `${characterId}|${campaignId}`;

/** The user's shortcuts, by character and campaign. Saving throws: the caller shows the error. */
export const QuickActionStore = defineStore('quickAction', () => {
  const byKey = ref<Record<string, QuickActionDto[]>>({});

  function set(characterId: string, campaignId: string, list: QuickActionDto[]): void {
    byKey.value[quickActionKey(characterId, campaignId)] = list;
  }

  async function fetch(characterId: string, campaignId: string): Promise<void> {
    const { data } = await api.get<QuickActionDto[]>(`character/${characterId}/quick-actions`, { params: { campaignId } });
    set(characterId, campaignId, data);
  }

  async function save(characterId: string, campaignId: string, list: SaveQuickActionDto[]): Promise<void> {
    const { data } = await api.put<QuickActionDto[]>(`character/${characterId}/quick-actions`, list, { params: { campaignId } });
    set(characterId, campaignId, data);
  }

  return { byKey, set, fetch, save };
});
