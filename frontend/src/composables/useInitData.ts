import { WorldStore } from 'src/stores/world';
import { CampaignStore } from 'src/stores/campaign';
import { AuthStore } from 'src/stores/auth';
import { CharacterTypeStore } from 'src/stores/characterType';

export async function initData() {
  const worldStore = WorldStore();
  const authStore = AuthStore();
  const campaignStore = CampaignStore();
  const characterTypeStore = CharacterTypeStore();

  const isOk = await authStore.verifyToken();
  if (isOk && isOk.isValid) {
    await worldStore.fetchAll();
    await campaignStore.fetchAll();
    await characterTypeStore.fetchAll();
  } else {
    authStore.logout();
  }
}
