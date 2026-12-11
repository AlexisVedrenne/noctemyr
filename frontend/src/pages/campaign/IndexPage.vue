<template>
  <q-page class="tables-page">
    <header class="page-head">
      <div class="page-title">
        <p class="kicker">{{ t('campaign.page.eyebrow') }}</p>
        <h1>{{ t('campaign.page.heading') }}</h1>
      </div>
      <q-input
        v-model="search"
        dense
        outlined
        dark
        clearable
        class="page-search"
        :placeholder="t('home.search.placeholder')"
        :aria-label="t('campaign.page.searchLabel')"
      >
        <template #prepend><q-icon name="mdi-magnify" /></template>
      </q-input>
      <q-btn unelevated no-caps color="primary" icon="mdi-plus" class="seuil-gleam create" :label="t('campaign.page.createBtn')" @click="createCampaign" />
    </header>

    <div class="filters">
      <RoleTabs v-model="role" :gm-count="byRole.gm.length" :player-count="byRole.player.length" />
      <div class="status-filter" role="group" :aria-label="t('campaign.page.statusFilter')">
        <button
          v-for="s in STATUS_FILTERS"
          :key="s"
          type="button"
          class="status-pill"
          :class="s !== 'all' ? `status-pill--${s}` : ''"
          :aria-pressed="status === s"
          @click="pickStatus(s)"
        >
          {{ s === 'all' ? t('campaign.page.all') : t(`home.status.${s}`) }}
          <span class="count">{{ countOf(s) }}</span>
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
      <div v-if="!shown.length && byRole[role].length" class="tables-empty">
        <p>{{ t('campaign.page.noMatch') }}</p>
        <q-btn flat no-caps :label="t('campaign.page.clearFilters')" @click="clearFilters" />
      </div>
      <!-- No table at all for this role. -->
      <div v-else-if="!shown.length" class="tables-empty">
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
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import CampaignForm from 'src/components/form/campaign/CampaignForm.vue';
import RoleTabs from 'src/components/campaign/RoleTabs.vue';
import TableRow from 'src/components/campaign/TableRow.vue';
import { CampaignStore } from 'src/stores/campaign';
import { WorldStore } from 'src/stores/world';
import dialog from 'src/plugin/dialog';
import notify from 'src/plugin/notify';
import { useTables } from 'src/composables/useTables';
import { useCampaignActions } from 'src/composables/useCampaignActions';
import { useAmbianceSound } from 'src/ambiances/useAmbianceSound';
import { fold, type HomeTable, type TableRole, type TableStatus } from 'src/components/home/homeModel';

type StatusFilter = 'all' | TableStatus;
const STATUS_FILTERS: StatusFilter[] = ['all', 'active', 'prep', 'paused', 'ended'];
/** Running first, then paused, in preparation, ended; most recently updated first within a status. */
const STATUS_ORDER: Record<TableStatus, number> = { active: 0, paused: 1, prep: 2, ended: 3 };

const { t } = useI18n();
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
  dialog.showDialogComponent(CampaignForm, () => campaignStore.fetchAll());
}
</script>

<style scoped>
.tables-page { padding: 48px 48px 64px; display: flex; flex-direction: column; gap: 24px; }

.page-head { display: flex; align-items: flex-end; gap: 16px; flex-wrap: wrap; }
.page-title { margin-right: auto; }
.kicker { margin: 0 0 4px; font-size: 0.75rem; letter-spacing: 0.14em; text-transform: uppercase; color: var(--ink-muted); }
.page-title h1 { margin: 0; font-size: clamp(2.5rem, 4vw, 3.5rem); line-height: 1.05; color: var(--ink); }
.page-search { width: 320px; }
.page-search :deep(.q-field__control) { background: rgba(4, 8, 15, 0.82); min-height: 44px; }
.page-search :deep(.q-field__prepend .q-icon) { color: var(--ink-muted); }
.create { min-height: 44px; }

.filters { display: flex; align-items: center; gap: 24px; flex-wrap: wrap; padding-bottom: 16px; border-bottom: 1px solid var(--line-soft); }
.status-filter { display: flex; gap: 8px; flex-wrap: wrap; }
.status-pill {
  display: inline-flex; align-items: center; gap: 8px;
  min-height: 36px; padding: 0 12px; border-radius: 4px;
  background: transparent; border: 1px solid var(--line-soft); color: var(--ink-muted);
  font-family: var(--font-mono); font-size: 0.75rem; letter-spacing: 0.06em; text-transform: uppercase;
  cursor: pointer; transition: border-color 0.15s, color 0.15s, background 0.15s;
}
.status-pill:hover { border-color: rgba(255, 255, 255, 0.3); color: var(--ink); }
.status-pill[aria-pressed='true'] { background: var(--gold); border-color: var(--gold); color: #111827; }
.status-pill--active[aria-pressed='true'] { background: rgba(22, 163, 74, 0.22); border-color: rgba(74, 222, 128, 0.6); color: #4ADE80; }
.status-pill--prep[aria-pressed='true'] { background: rgba(2, 80, 204, 0.3); border-color: rgba(147, 184, 245, 0.6); color: #93B8F5; }
.status-pill--paused[aria-pressed='true'] { background: rgba(217, 119, 6, 0.22); border-color: rgba(251, 191, 36, 0.6); color: #FBBF24; }
.status-pill--ended[aria-pressed='true'] { background: rgba(255, 255, 255, 0.1); border-color: rgba(255, 255, 255, 0.35); color: var(--ink); }
.count { font-size: 0.75rem; padding: 0 6px; border-radius: 99px; background: rgba(255, 255, 255, 0.08); color: inherit; }

.tables { display: flex; flex-direction: column; gap: 16px; }
.table-in { animation: tables-in 0.5s var(--ease-out) both; animation-delay: calc(var(--i) * 50ms); }
@keyframes tables-in { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
.tables-empty {
  display: flex; flex-direction: column; align-items: flex-start; gap: 16px;
  padding: 32px; border: 1px dashed var(--gold-line); border-radius: 8px; background: rgba(253, 200, 0, 0.03);
}
.tables-empty p { margin: 0; color: var(--ink); }
.tables-empty .hint { color: var(--ink-muted); }

@media (max-width: 760px) {
  .tables-page { padding: 24px 16px 96px; }
  .page-search { width: 100%; order: 3; }
}
</style>
