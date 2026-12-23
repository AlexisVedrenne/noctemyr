<template>
  <q-page class="seuil-list-page admin-page">
    <header class="seuil-head">
      <div class="seuil-head-title">
        <p class="seuil-kicker">{{ isSuperAdmin ? t('admin.page.kicker') : t('admin.page.title') }}</p>
        <h1>{{ isSuperAdmin ? t('admin.page.title') : t('admin.conditions.title') }}</h1>
      </div>
    </header>

    <!-- Sticky tabs, one count each (an Admin only has the conditions: no tabs) -->
    <div v-if="tabs.length > 1" class="admin-tabs-bar">
      <q-tabs
        :model-value="tab"
        no-caps
        inline-label
        align="left"
        outside-arrows
        mobile-arrows
        class="admin-tabs"
        active-class="admin-tab--active"
        indicator-color="primary"
        :aria-label="t('admin.page.tabsLabel')"
        @update:model-value="pickTab"
      >
        <q-tab v-for="tb in tabs" :key="tb.name" :name="tb.name" :icon="tb.icon" :label="tb.label" class="admin-tab">
          <span v-if="loadState[tb.name] === 'ok'" class="seuil-count tab-count">{{ tb.count }}</span>
        </q-tab>
      </q-tabs>
    </div>

    <q-tab-panels v-model="tab" animated transition-prev="fade" transition-next="fade" class="admin-panels">
      <q-tab-panel v-if="isSuperAdmin" name="accounts" class="admin-tab-panel">
        <AdminRegistration />
        <AdminStorage />
        <AdminAccounts :state="loadState.accounts" @reload="loadAccounts" />
      </q-tab-panel>
      <q-tab-panel name="conditions" class="admin-tab-panel">
        <AdminConditions :state="loadState.conditions" @reload="loadConditions" />
      </q-tab-panel>
      <q-tab-panel v-if="isSuperAdmin" name="systems" class="admin-tab-panel">
        <AdminGameSystems :state="loadState.systems" :error-message="systemsError" @reload="loadSystems" />
      </q-tab-panel>
    </q-tab-panels>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { AdminStore } from 'src/stores/admin';
import { ConditionStore } from 'src/stores/condition';
import { GameSystemStore } from 'src/stores/gameSystem';
import session from 'src/plugin/localStorage';
import { apiErrorMessage } from 'src/plugin/apiError';
import { useAmbianceSound } from 'src/ambiances/useAmbianceSound';
import AdminAccounts from 'src/components/admin/AdminAccounts.vue';
import AdminRegistration from 'src/components/admin/AdminRegistration.vue';
import AdminStorage from 'src/components/admin/AdminStorage.vue';
import AdminConditions from 'src/components/admin/AdminConditions.vue';
import AdminGameSystems from 'src/components/admin/AdminGameSystems.vue';

type AdminTab = 'accounts' | 'conditions' | 'systems';
type LoadState = 'loading' | 'ok' | 'error';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const adminStore = AdminStore();
const conditionStore = ConditionStore();
const gameSystemStore = GameSystemStore();
const { play } = useAmbianceSound();

// Same rule as the router guard and the server: an Admin only manages the conditions.
const isSuperAdmin = session.getUser()?.roles?.some((r) => r.name === 'SuperAdmin') ?? false;
const TAB_NAMES: AdminTab[] = isSuperAdmin ? ['accounts', 'conditions', 'systems'] : ['conditions'];
const DEFAULT_TAB: AdminTab = TAB_NAMES[0] ?? 'conditions';

// One state per tab: a slow or failed request never shows a fake "0".
const loadState = reactive<Record<AdminTab, LoadState>>({ accounts: 'loading', conditions: 'loading', systems: 'loading' });
const systemsError = ref('');

const tabs = computed(() => TAB_NAMES.map((name) => ({
  name,
  icon: { accounts: 'mdi-account-multiple-outline', conditions: 'mdi-shield-star-outline', systems: 'mdi-dice-d20-outline' }[name],
  label: t(`admin.page.tabs.${name}`),
  count: { accounts: adminStore.users.length, conditions: conditionStore.definitions.length, systems: gameSystemStore.systems.length }[name],
})));

// The tab lives in the address (?tab=...): reload, back button and old links keep it.
const tabFromQuery = (): AdminTab => {
  const q = route.query.tab;
  return typeof q === 'string' && (TAB_NAMES as string[]).includes(q) ? (q as AdminTab) : DEFAULT_TAB;
};
const tab = ref<AdminTab>(tabFromQuery());
watch(() => route.query.tab, () => { tab.value = tabFromQuery(); });
function pickTab(value: string | number) {
  const next = String(value) as AdminTab;
  if (!TAB_NAMES.includes(next) || next === tab.value) return;
  play('page');
  tab.value = next;
  void router.replace({ query: { ...route.query, tab: next === DEFAULT_TAB ? undefined : next } });
}

async function loadAccounts() {
  loadState.accounts = 'loading';
  const [users, invitations] = await Promise.all([adminStore.fetchUsers(), adminStore.fetchInvitations()]);
  loadState.accounts = users && invitations ? 'ok' : 'error';
}
async function loadConditions() {
  loadState.conditions = 'loading';
  // Always reloaded: the usage counts change as games go on.
  loadState.conditions = (await conditionStore.fetchDefinitions()) ? 'ok' : 'error';
}
async function loadSystems() {
  loadState.systems = 'loading';
  systemsError.value = '';
  try {
    await gameSystemStore.fetchAllAdmin();
    loadState.systems = 'ok';
  } catch (error: unknown) {
    systemsError.value = apiErrorMessage(error);
    loadState.systems = 'error';
  }
}

onMounted(() => {
  // Independent loads: one failure only marks its own tab.
  void loadConditions();
  if (isSuperAdmin) {
    void loadAccounts();
    void loadSystems();
  }
});
</script>

<style scoped>
.admin-page { gap: 0; }
.admin-page .seuil-head { margin-bottom: 24px; }

/* --- Tabs: night bar, gold indicator, stuck under the top once scrolled (as a world's page) --- */
.admin-tabs-bar {
  position: sticky; top: 0; z-index: 10;
  margin: 0 -48px; padding: 0 32px;
  background: rgba(4, 8, 15, 0.96);
  border-bottom: 1px solid var(--line-soft);
}
.admin-tab { min-height: 56px; padding: 0 16px; color: var(--ink-muted); font-family: var(--font-display); }
.admin-tab :deep(.q-tab__label) { font-size: 1.05rem; font-weight: 400; }
.admin-tab :deep(.q-tab__icon) { font-size: 18px; }
.admin-tab :deep(.q-tab__indicator) { height: 2px; }
.admin-tab--active { color: var(--gold); }
.tab-count { margin-left: 8px; font-family: var(--font-mono); color: var(--ink); }

.admin-panels { background: transparent !important; }
.admin-tab-panel { padding: 24px 0 0; }

@media (max-width: 760px) {
  .admin-tabs-bar { margin: 0 -16px; padding: 0; }
  .admin-tab-panel { padding-top: 24px; }
}
</style>
