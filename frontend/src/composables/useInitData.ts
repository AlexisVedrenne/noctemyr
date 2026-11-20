import { WorldStore } from 'src/stores/world';
import { CampaignStore } from 'src/stores/campaign';
import { AuthStore } from 'src/stores/auth';
import { CharacterTypeStore } from 'src/stores/characterType';
import session from 'src/plugin/localStorage';

export async function initData() {
  // No session (login / register pages): nothing to load, nothing to log out of.
  if (!session.getSession()?.accessToken) return;

  const authStore = AuthStore();
  const isOk = await authStore.verifyToken();
  if (isOk && isOk.isValid) {
    await WorldStore().fetchAll();
    await CampaignStore().fetchAll();
    await CharacterTypeStore().fetchAll();
  } else {
    // Token rejected: the 401 interceptor already said the session expired; just drop it.
    session.destroySession();
  }
}
