import { computed } from 'vue';
import { CampaignStore } from 'src/stores/campaign';
import session from 'src/plugin/localStorage';
import { toHomeTable, type HomeTable } from 'src/components/home/homeModel';

/**
 * The user's tables (campaigns they run or play at), as the home page and the
 * campaigns page show them. Unsorted: each page orders them its own way.
 */
export function useTables() {
  const campaignStore = CampaignStore();
  const userId = session.getUser()?.id ?? null;
  const tables = computed<HomeTable[]>(() => [
    ...campaignStore.ownedCampaigns.map((c) => toHomeTable(c, true, userId)),
    ...campaignStore.sharedCampaigns.map((c) => toHomeTable(c, false, userId)),
  ].filter((x): x is HomeTable => !!x));
  return { tables };
}
