<template>
  <section class="home-tables" :aria-labelledby="`${uid}-title`">
    <div class="home-head">
      <h2 :id="`${uid}-title`">{{ t('home.tables.title') }}</h2>
      <RoleTabs v-model="tab" :gm-count="gmTables.length" :player-count="playerTables.length" />
      <span class="rule" aria-hidden="true" />
      <router-link :to="{ name: 'campaign' }" class="more seuil-text-btn">{{ t('home.tables.all') }}</router-link>
    </div>

    <div :key="tab" class="tables">
      <TableRow v-for="(tb, i) in shown" :key="tb.id" :table="tb" class="table-in" :style="{ '--i': i }" />

      <div v-if="!shown.length" class="tables-empty">
        <p>{{ tab === 'gm' ? t('home.tables.emptyGm') : t('home.tables.emptyPlayer') }}</p>
        <q-btn v-if="tab === 'gm'" outline no-caps icon="mdi-plus" :label="t('home.createCampaign')" @click="$emit('new-campaign')" />
        <p v-else class="hint">{{ t('home.joinHint') }}</p>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import TableRow from 'src/components/campaign/TableRow.vue';
import RoleTabs from 'src/components/campaign/RoleTabs.vue';
import type { HomeTable, TableRole } from './homeModel';

const props = defineProps<{ tables: HomeTable[] }>();
defineEmits<{ 'new-campaign': [] }>();

const MAX_ROWS = 6;
const { t } = useI18n();
const uid = `tables-${Math.random().toString(36).slice(2, 8)}`;

const gmTables = computed(() => props.tables.filter((tb) => tb.role === 'gm'));
const playerTables = computed(() => props.tables.filter((tb) => tb.role === 'player'));

// The tab with tables first (a player who runs nothing lands on "I play").
const tab = ref<TableRole>('gm');
watch(() => [gmTables.value.length, playerTables.value.length], ([gm, pl]) => {
  if (!gm && pl) tab.value = 'player';
}, { immediate: true });

const shown = computed(() => (tab.value === 'gm' ? gmTables.value : playerTables.value).slice(0, MAX_ROWS));
</script>

<style scoped>
.home-head { display: flex; align-items: center; gap: 16px; margin-bottom: 24px; flex-wrap: wrap; }
.home-head h2 { font-size: 2rem; margin: 0; line-height: 1.1; color: var(--ink); }
.rule { flex: 1; height: 1px; min-width: 40px; background: linear-gradient(90deg, var(--line), transparent); }
.more { display: inline-flex; align-items: center; min-height: 44px; color: var(--gold); font-family: var(--font-display); font-size: 1rem; white-space: nowrap; text-decoration: none; --cartouche-inset: 6px -12px; }


.tables { display: flex; flex-direction: column; gap: 16px; }
.table-in { animation: tables-in 0.5s var(--ease-out) both; animation-delay: calc(var(--i) * 70ms); }
@keyframes tables-in { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }

.tables-empty {
  display: flex; flex-direction: column; align-items: flex-start; gap: 16px;
  padding: 32px; border: 1px dashed var(--gold-line); border-radius: 8px; background: rgba(253, 200, 0, 0.03);
}
.tables-empty p { margin: 0; color: var(--ink-muted); }

</style>
