import { defineBoot } from '#q-app/wrappers';
import { WorldStore } from 'src/stores/world';
import { CampaignStore } from 'src/stores/campaign';
import { AuthStore } from 'src/stores/auth';
import { CharacterTypeStore } from 'src/stores/characterType';

const worldStore = WorldStore();
const authStore = AuthStore();
const campaignStore = CampaignStore();
const characterTypeStore = CharacterTypeStore();

async function initData() {
  const isOk = await authStore.verifyToken();
  if (isOk && isOk.isValid) {
    await worldStore.fetchAll();
    await campaignStore.fetchAll();
    await characterTypeStore.fetchAll();
  } else {
    authStore.logout();
  }
}

export default defineBoot(async (/* { app, router, ... } */) => {
  await initData();
});

export { initData };
