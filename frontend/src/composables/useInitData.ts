import { WorldStore } from 'src/stores/world';
import { CampaignStore } from 'src/stores/campaign';
import { AuthStore } from 'src/stores/auth';
import { CharacterTypeStore } from 'src/stores/characterType';
import session from 'src/plugin/localStorage';

export async function initData() {
  const worldStore = WorldStore();
  const authStore = AuthStore();
  const campaignStore = CampaignStore();
  const characterTypeStore = CharacterTypeStore();

  // No session (login / register pages): nothing to verify, skip the request that would 401.
  const hasToken = !!session.getSession()?.accessToken;
  const isOk = hasToken ? await authStore.verifyToken() : null;
  if (isOk && isOk.isValid) {
    await worldStore.fetchAll();
    await campaignStore.fetchAll();
    await characterTypeStore.fetchAll();
  } else {
    authStore.logout();
  }
}
