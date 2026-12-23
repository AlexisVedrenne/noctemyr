<template>
  <q-page class="seuil-list-page">
    <header class="seuil-head">
      <div class="seuil-head-title">
        <p class="seuil-kicker">{{ t('campaign.page.eyebrow') }}</p>
        <h1>{{ t('campaign.page.heading') }}</h1>
      </div>
      <q-input
        v-model="search"
        dense
        outlined
        dark
        clearable
        class="seuil-search"
        :placeholder="t('home.search.placeholder')"
        :aria-label="t('campaign.page.searchLabel')"
      >
        <template #prepend><q-icon name="mdi-magnify" /></template>
      </q-input>
      <q-btn unelevated no-caps color="primary" icon="mdi-plus" class="seuil-gleam seuil-head-btn" :label="t('campaign.page.createBtn')" @click="createCampaign" />
    </header>

    <div class="seuil-filters">
      <RoleTabs v-model="role" :gm-count="byRole.gm.length" :player-count="byRole.player.length" />
      <div class="seuil-pills" role="group" :aria-label="t('campaign.page.statusFilter')">
        <button
          v-for="s in STATUS_FILTERS"
          :key="s"
          type="button"
          class="seuil-pill"
          :class="s !== 'all' ? `status-pill--${s}` : ''"
          :aria-pressed="status === s"
          @click="pickStatus(s)"
        >
          {{ s === 'all' ? t('campaign.page.all') : t(`home.status.${s}`) }}
          <span class="seuil-count">{{ countOf(s) }}</span>
        </button>
      </div>
    </div>

    <div :key="`${role}-${status}`" class="tables">
      <TableRow
        v-for="(tb, i) in shown"
        :key="tb.id"
        :table="tb"
        manage
        class="table-in"
        :style="{ '--i': Math.min(i, 8) }"
        @settings="openSettings(tb.id)"
        @delete="removeCampaign(tb.id, tb.name)"
      />

      <!-- Nothing matches the search or the status: say it, offer to clear. -->
      <div v-if="!shown.length && byRole[role].length" class="seuil-list-empty">
        <p>{{ t('campaign.page.noMatch') }}</p>
        <q-btn flat no-caps :label="t('campaign.page.clearFilters')" @click="clearFilters" />
      </div>
      <!-- No table at all for this role. -->
      <div v-else-if="!shown.length" class="seuil-list-empty">
        <template v-if="role === 'gm'">
          <p>{{ t('home.tables.emptyGm') }}</p>
          <p class="hint">{{ hasWorld ? t('campaign.page.emptyHint') : t('campaign.page.noWorldHint') }}</p>
          <q-btn unelevated no-caps color="primary" icon="mdi-plus" :label="t('campaign.page.createBtn')" @click="createCampaign" />
        </template>
        <template v-else>
          <p>{{ t('home.tables.emptyPlayer') }}</p>
          <p class="hint">{{ t('home.joinHint') }}</p>
        </template>
      </div>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useQuasar } from 'quasar';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import CampaignForm from 'src/components/form/campaign/CampaignForm.vue';
import RoleTabs from 'src/components/campaign/RoleTabs.vue';
import TableRow from 'src/components/campaign/TableRow.vue';
import { CampaignStore } from 'src/stores/campaign';
import { WorldStore } from 'src/stores/world';
import notify from 'src/plugin/notify';
import { useTables } from 'src/composables/campaigns/useTables';
import { useCampaignActions } from 'src/composables/campaigns/useCampaignActions';
import { useAmbianceSound } from 'src/ambiances/useAmbianceSound';
import { fold, type HomeTable, type TableRole, type TableStatus } from 'src/components/home/homeModel';

type StatusFilter = 'all' | TableStatus;
const STATUS_FILTERS: StatusFilter[] = ['all', 'active', 'prep', 'paused', 'ended'];
/** Running first, then paused, in preparation, ended; most recently updated first within a status. */
const STATUS_ORDER: Record<TableStatus, number> = { active: 0, paused: 1, prep: 2, ended: 3 };

const { t } = useI18n();
const $q = useQuasar();
const router = useRouter();
const campaignStore = CampaignStore();
const worldStore = WorldStore();
const { tables } = useTables();
const { openSettings, removeCampaign } = useCampaignActions();
const { play } = useAmbianceSound();

const hasWorld = computed(() => worldStore.ownedWorlds.length > 0);

const sorted = computed(() => [...tables.value].sort((a, b) =>
  STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || b.updatedAt.localeCompare(a.updatedAt)));
const byRole = computed<Record<TableRole, HomeTable[]>>(() => ({
  gm: sorted.value.filter((tb) => tb.role === 'gm'),
  player: sorted.value.filter((tb) => tb.role === 'player'),
}));

// The tab with tables first (a player who runs nothing lands on "I play").
const role = ref<TableRole>('gm');
watch(() => [byRole.value.gm.length, byRole.value.player.length], ([gm, pl]) => {
  if (!gm && pl) role.value = 'player';
}, { immediate: true });

const status = ref<StatusFilter>('all');
const search = ref<string | null>('');

/** Name, world or game master, accents ignored. */
const matching = computed(() => {
  const q = fold((search.value ?? '').trim());
  const list = byRole.value[role.value];
  return q ? list.filter((tb) => fold(`${tb.name} ${tb.worldName} ${tb.gmName ?? ''}`).includes(q)) : list;
});
const shown = computed(() => (status.value === 'all' ? matching.value : matching.value.filter((tb) => tb.status === status.value)));
const countOf = (s: StatusFilter) => (s === 'all' ? matching.value.length : matching.value.filter((tb) => tb.status === s).length);

function pickStatus(s: StatusFilter) {
  if (status.value === s) return;
  play('tick');
  status.value = s;
}

function clearFilters() {
  search.value = '';
  status.value = 'all';
}

/** A campaign lives in a world: the form asks which one; without any world, go create one first. */
function createCampaign() {
  play('tick');
  if (!hasWorld.value) {
    notify.warningNotify(t('campaign.page.noWorldHint'));
    void router.push({ name: 'world' });
    return;
  }
  $q.dialog({ component: CampaignForm, componentProps: {} }).onOk(() => { void campaignStore.fetchAll(); });
}
</script>

<style scoped>
/* Each status keeps its colour once chosen (the "all" pill is gold, see seuil.css). */
.status-pill--active[aria-pressed='true'] { background: rgba(22, 163, 74, 0.22); border-color: rgba(74, 222, 128, 0.6); color: #4ADE80; }
.status-pill--prep[aria-pressed='true'] { background: rgba(2, 80, 204, 0.3); border-color: rgba(147, 184, 245, 0.6); color: #93B8F5; }
.status-pill--paused[aria-pressed='true'] { background: rgba(217, 119, 6, 0.22); border-color: rgba(251, 191, 36, 0.6); color: #FBBF24; }
.status-pill--ended[aria-pressed='true'] { background: rgba(255, 255, 255, 0.1); border-color: rgba(255, 255, 255, 0.35); color: var(--ink); }
.tables { display: flex; flex-direction: column; gap: 16px; }
.table-in { animation: tables-in 0.5s var(--ease-out) backwards; animation-delay: calc(var(--i) * 50ms); }
@keyframes tables-in { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
</style>
