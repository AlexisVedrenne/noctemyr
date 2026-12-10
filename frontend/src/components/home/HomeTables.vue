<template>
  <section class="home-tables" :aria-labelledby="`${uid}-title`">
    <div class="home-head">
      <h2 :id="`${uid}-title`">{{ t('home.tables.title') }}</h2>
      <q-tabs
        v-model="tab"
        dense
        no-caps
        inline-label
        class="role-tabs"
        active-class="role-tab--active"
        indicator-color="primary"
        :aria-label="t('home.tables.role')"
        @update:model-value="play('page')"
      >
        <q-tab name="gm" icon="mdi-crown" :label="t('home.tables.gm')" class="role-tab">
          <span class="count">{{ gmTables.length }}</span>
        </q-tab>
        <q-tab name="player" icon="mdi-sword" :label="t('home.tables.player')" class="role-tab">
          <span class="count">{{ playerTables.length }}</span>
        </q-tab>
      </q-tabs>
      <span class="rule" aria-hidden="true" />
      <router-link :to="{ name: 'campaign' }" class="more">{{ t('home.tables.all') }}</router-link>
    </div>

    <div :key="tab" class="tables">
      <article v-for="(tb, i) in shown" :key="tb.id" class="table-row" :style="{ '--i': i }" @click="go(tb)">
        <div class="table-art"><AmbianceScene :ambiance="tb.ambiance" :cover-url="tb.coverId ? mediaUrl(tb.coverId, true) : null" mini /></div>
        <div class="table-main">
          <div><span class="seuil-chip" :class="`seuil-chip--${tb.status}`"><span class="dot" />{{ t(`home.status.${tb.status}`) }}</span></div>
          <h3>{{ tb.name }}</h3>
          <div class="table-meta">
            <span v-if="tb.worldName"><q-icon name="mdi-earth" size="14px" />{{ tb.worldName }}</span>
            <span v-if="tb.system"><q-icon name="mdi-dice-multiple" size="14px" />{{ tb.system }}</span>
            <span v-if="tb.role === 'player' && tb.gmName"><q-icon name="mdi-crown" size="14px" />{{ t('home.tables.gmBy', { name: tb.gmName }) }}</span>
            <span v-else-if="tb.updatedAt"><q-icon name="mdi-clock-outline" size="14px" />{{ relativeTime(tb.updatedAt, locale) }}</span>
          </div>
        </div>
        <div class="table-side">
          <div v-if="tb.players.length" class="faces" role="img" :aria-label="t('home.tables.players', tb.players.length)">
            <span v-for="p in tb.players.slice(0, 3)" :key="p.id" :style="{ background: p.color }" :title="p.pseudo">{{ p.initial }}</span>
            <span v-if="tb.players.length > 3" class="more-faces">+{{ tb.players.length - 3 }}</span>
          </div>
          <q-btn
            no-caps
            :unelevated="action(tb).kind !== 'prepare'"
            :outline="action(tb).kind === 'prepare'"
            :color="action(tb).kind === 'prepare' ? undefined : 'secondary'"
            :icon="action(tb).kind === 'prepare' ? 'mdi-book-open-variant' : 'mdi-play'"
            :label="action(tb).label"
            :aria-label="t('home.tables.action', { action: action(tb).label, name: tb.name })"
            class="row-go"
            :to="{ name: 'gameCampaign', params: { id: tb.id } }"
            @click.stop="play('tick')"
          />
        </div>
      </article>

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
import { useRouter } from 'vue-router';
import AmbianceScene from 'src/components/ambiance/AmbianceScene.vue';
import { mediaUrl } from 'src/utils/mediaUrl';
import { useAmbianceSound } from 'src/ambiances/useAmbianceSound';
import { relativeTime, type HomeTable } from './homeModel';

const props = defineProps<{ tables: HomeTable[] }>();
defineEmits<{ 'new-campaign': [] }>();

const MAX_ROWS = 6;
const { t, locale } = useI18n();
const router = useRouter();
const { play } = useAmbianceSound();
const uid = `tables-${Math.random().toString(36).slice(2, 8)}`;

const gmTables = computed(() => props.tables.filter((tb) => tb.role === 'gm'));
const playerTables = computed(() => props.tables.filter((tb) => tb.role === 'player'));

// The tab with tables first (a player who runs nothing lands on "I play").
const tab = ref<'gm' | 'player'>('gm');
watch(() => [gmTables.value.length, playerTables.value.length], ([gm, pl]) => {
  if (!gm && pl) tab.value = 'player';
}, { immediate: true });

const shown = computed(() => (tab.value === 'gm' ? gmTables.value : playerTables.value).slice(0, MAX_ROWS));

function action(tb: HomeTable): { kind: 'prepare' | 'play'; label: string } {
  if (tb.role === 'gm') {
    return tb.status === 'prep' ? { kind: 'prepare', label: t('home.tables.prepare') } : { kind: 'play', label: t('home.tables.play') };
  }
  return { kind: 'play', label: tb.status === 'active' ? t('home.tables.join') : t('home.tables.open') };
}

/** A click anywhere on the row opens the table (the button is the keyboard's way). */
function go(tb: HomeTable) {
  play('tick');
  void router.push({ name: 'gameCampaign', params: { id: tb.id } });
}
</script>

<style scoped>
.home-head { display: flex; align-items: center; gap: 16px; margin-bottom: 24px; flex-wrap: wrap; }
.home-head h2 { font-size: 2rem; margin: 0; line-height: 1.1; color: var(--ink); }
.rule { flex: 1; height: 1px; min-width: 40px; background: linear-gradient(90deg, var(--line), transparent); }
.more { display: inline-flex; align-items: center; min-height: 44px; color: var(--gold); font-family: var(--font-display); font-size: 1rem; white-space: nowrap; text-decoration: none; }
.more:hover { text-decoration: underline; text-underline-offset: 4px; }

.role-tabs { background: var(--night-1); border: 1px solid var(--line-soft); border-radius: 8px; padding: 4px; }
.role-tab { min-height: 40px; border-radius: 4px; padding: 0 12px; font-family: var(--font-display); font-size: 1rem; color: var(--ink-muted); }
.role-tab--active { color: var(--gold); background: var(--night-2); }
.role-tab :deep(.q-tab__label) { font-size: 1rem; font-weight: 400; }
.role-tab :deep(.q-tab__icon) { font-size: 16px; }
.role-tab :deep(.q-tab__indicator) { height: 2px; }
.count { margin-left: 8px; font-family: var(--font-mono); font-size: 0.75rem; padding: 0 6px; border-radius: 99px; background: rgba(255, 255, 255, 0.08); color: var(--ink); }

.tables { display: flex; flex-direction: column; gap: 16px; }
.table-row {
  position: relative; cursor: pointer;
  display: grid; grid-template-columns: 220px minmax(0, 1fr) auto; align-items: center; gap: 24px;
  background: var(--night-1); border: 1px solid var(--line-soft); border-radius: 8px; overflow: hidden; padding-right: 24px;
  transition: border-color 0.2s, background 0.2s, transform 0.2s var(--ease-out);
  animation: tables-in 0.5s var(--ease-out) both; animation-delay: calc(var(--i) * 70ms);
}
.table-row:hover { border-color: var(--line); background: #0D1B3B; transform: translateX(4px); }
.table-row:focus-within { border-color: var(--gold); }
@keyframes tables-in { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
.table-art { position: relative; height: 116px; overflow: hidden; }
.table-art :deep(.amb-scene) { transition: transform 0.8s var(--ease-out); }
.table-row:hover .table-art :deep(.amb-scene) { transform: scale(1.08); }
.table-art::after { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, rgba(10, 22, 48, 0) 50%, var(--night-1)); transition: background 0.2s; }
.table-row:hover .table-art::after { background: linear-gradient(90deg, rgba(13, 27, 59, 0) 50%, #0D1B3B); }
.table-main { min-width: 0; display: flex; flex-direction: column; gap: 4px; padding: 12px 0; }
.table-main h3 { margin: 0; font-size: 1.5rem; line-height: 1.2; color: var(--ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.table-meta { display: flex; flex-wrap: wrap; gap: 4px 16px; color: var(--ink-muted); font-size: 0.75rem; }
.table-meta span { display: inline-flex; align-items: center; gap: 4px; }
.table-side { display: flex; align-items: center; gap: 24px; }
.faces { display: flex; }
.faces span {
  width: 32px; height: 32px; border-radius: 50%; margin-left: -8px;
  display: grid; place-items: center;
  font-family: var(--font-display); font-size: 0.875rem; color: #111827;
  border: 2px solid var(--night-1); transition: margin 0.2s;
}
.faces span:first-child { margin-left: 0; }
.table-row:hover .faces span:not(:first-child) { margin-left: -2px; }
.faces .more-faces { background: var(--night-2); color: var(--ink); font-family: var(--font-mono); font-size: 0.75rem; }
.row-go { min-height: 44px; min-width: 112px; }

.tables-empty {
  display: flex; flex-direction: column; align-items: flex-start; gap: 16px;
  padding: 32px; border: 1px dashed var(--gold-line); border-radius: 8px; background: rgba(253, 200, 0, 0.03);
}
.tables-empty p { margin: 0; color: var(--ink-muted); }

@media (prefers-reduced-motion: reduce) {
  .table-row { animation: none; }
}
@media (max-width: 760px) {
  .table-row { grid-template-columns: 96px minmax(0, 1fr); padding-right: 16px; gap: 16px; }
  .table-side { grid-column: 1 / -1; padding: 0 0 16px 16px; justify-content: space-between; }
}
</style>
