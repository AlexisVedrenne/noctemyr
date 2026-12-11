<template>
  <article class="table-row" @click="go">
    <div class="table-art"><AmbianceScene :ambiance="table.ambiance" :cover-url="table.coverId ? mediaUrl(table.coverId, true) : null" mini /></div>
    <div class="table-main">
      <div><span class="seuil-chip" :class="`seuil-chip--${table.status}`"><span class="dot" />{{ t(`home.status.${table.status}`) }}</span></div>
      <h3>{{ table.name }}</h3>
      <div class="table-meta">
        <span v-if="table.worldName"><q-icon name="mdi-earth" size="14px" />{{ table.worldName }}</span>
        <span v-if="table.system"><q-icon name="mdi-dice-multiple" size="14px" />{{ table.system }}</span>
        <span v-if="table.role === 'player' && table.gmName"><q-icon name="mdi-crown" size="14px" />{{ t('home.tables.gmBy', { name: table.gmName }) }}</span>
        <span v-else-if="table.updatedAt"><q-icon name="mdi-clock-outline" size="14px" />{{ relativeTime(table.updatedAt, locale) }}</span>
      </div>
    </div>
    <div class="table-side" @click.stop>
      <div v-if="table.players.length" class="faces" role="img" :aria-label="t('home.tables.players', table.players.length)">
        <span v-for="p in table.players.slice(0, 3)" :key="p.id" :style="{ background: p.color }" :title="p.pseudo">{{ p.initial }}</span>
        <span v-if="table.players.length > 3" class="more-faces">+{{ table.players.length - 3 }}</span>
      </div>
      <!-- The GM's tools on their table (the campaigns page). -->
      <div v-if="manage && table.role === 'gm'" class="tools">
        <q-btn flat round icon="mdi-cog" :aria-label="t('campaign.page.settingsOf', { name: table.name })" @click="$emit('settings', table)">
          <q-tooltip>{{ t('home.stage.settings') }}</q-tooltip>
        </q-btn>
        <q-btn v-if="table.owned" flat round icon="mdi-delete-outline" class="tool-delete" :aria-label="t('campaign.page.deleteOf', { name: table.name })" @click="$emit('delete', table)">
          <q-tooltip>{{ t('campaign.card.deleteTitle') }}</q-tooltip>
        </q-btn>
      </div>
      <q-btn
        no-caps
        :unelevated="action.kind !== 'prepare'"
        :outline="action.kind === 'prepare'"
        :color="action.kind === 'prepare' ? undefined : 'secondary'"
        :icon="action.kind === 'prepare' ? 'mdi-book-open-variant' : 'mdi-play'"
        :label="action.label"
        :aria-label="t('home.tables.action', { action: action.label, name: table.name })"
        class="row-go"
        :to="{ name: 'gameCampaign', params: { id: table.id } }"
        @click="play('tick')"
      />
    </div>
  </article>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import AmbianceScene from 'src/components/ambiance/AmbianceScene.vue';
import { mediaUrl } from 'src/utils/mediaUrl';
import { useAmbianceSound } from 'src/ambiances/useAmbianceSound';
import { relativeTime, type HomeTable } from 'src/components/home/homeModel';

/**
 * A table as a horizontal banner (home "Your tables", campaigns page): still scenery,
 * status, name, world, system, GM or date, players, and the button that opens it.
 */
const props = withDefaults(defineProps<{ table: HomeTable; manage?: boolean }>(), { manage: false });
defineEmits<{ settings: [table: HomeTable]; delete: [table: HomeTable] }>();

const { t, locale } = useI18n();
const router = useRouter();
const { play } = useAmbianceSound();

const action = computed<{ kind: 'prepare' | 'play'; label: string }>(() => {
  const tb = props.table;
  if (tb.role === 'gm') {
    return tb.status === 'prep' ? { kind: 'prepare', label: t('home.tables.prepare') } : { kind: 'play', label: t('home.tables.play') };
  }
  return { kind: 'play', label: tb.status === 'active' ? t('home.tables.join') : t('home.tables.open') };
});

/** A click anywhere on the row opens the table (the button is the keyboard's way). */
function go() {
  play('tick');
  void router.push({ name: 'gameCampaign', params: { id: props.table.id } });
}
</script>

<style scoped>
.table-row {
  position: relative; cursor: pointer;
  display: grid; grid-template-columns: 220px minmax(0, 1fr) auto; align-items: center; gap: 24px;
  background: var(--night-1); border: 1px solid var(--line-soft); border-radius: 8px; overflow: hidden; padding-right: 24px;
  transition: border-color 0.2s, background 0.2s, transform 0.2s var(--ease-out);
}
.table-row:hover { border-color: var(--line); background: #0D1B3B; transform: translateX(4px); }
.table-row:focus-within { border-color: var(--gold); }
.table-art { position: relative; height: 116px; overflow: hidden; }
.table-art :deep(.amb-scene) { transition: transform 0.8s var(--ease-out); }
.table-row:hover .table-art :deep(.amb-scene) { transform: scale(1.08); }
.table-art::after { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, rgba(10, 22, 48, 0) 50%, var(--night-1)); transition: background 0.2s; }
.table-row:hover .table-art::after { background: linear-gradient(90deg, rgba(13, 27, 59, 0) 50%, #0D1B3B); }
.table-main { min-width: 0; display: flex; flex-direction: column; gap: 4px; padding: 12px 0; }
.table-main h3 { margin: 0; font-size: 1.5rem; line-height: 1.2; color: var(--ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.table-meta { display: flex; flex-wrap: wrap; gap: 4px 16px; color: var(--ink-muted); font-size: 0.75rem; }
.table-meta span { display: inline-flex; align-items: center; gap: 4px; }
.table-side { display: flex; align-items: center; gap: 24px; cursor: default; }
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
/* GM tools: shown on hover or keyboard focus, always on touch screens. */
.tools { display: flex; gap: 4px; opacity: 0; transition: opacity 0.2s; }
.table-row:hover .tools, .table-row:focus-within .tools { opacity: 1; }
@media (hover: none) { .tools { opacity: 1; } }
.tools .q-btn { color: var(--ink-muted) !important; }
.tools .q-btn:hover { color: var(--gold) !important; }
.tools .tool-delete:hover { color: #F87171 !important; }
.row-go { min-height: 44px; min-width: 112px; }

@media (max-width: 760px) {
  .table-row { grid-template-columns: 96px minmax(0, 1fr); padding-right: 16px; gap: 16px; }
  .table-side { grid-column: 1 / -1; padding: 0 16px 16px; justify-content: space-between; gap: 12px; }
  .tools { opacity: 1; }
}
</style>
