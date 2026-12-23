<template>
  <div class="mp">
    <!-- Search, new map, export / import -->
    <div class="mp-tools">
      <label class="mp-search">
        <q-icon name="mdi-magnify" size="18px" class="mp-search-icon" />
        <input
          v-model="search"
          type="search"
          :placeholder="t('game.scenesPanel.searchPlaceholder')"
          :aria-label="t('game.scenesPanel.searchPlaceholder')"
        />
        <button v-if="search" type="button" class="mp-clear" :aria-label="t('game.scenesPanel.clearSearch')" @click="search = ''">
          <q-icon name="mdi-close" size="16px" />
        </button>
      </label>
      <button type="button" class="mp-create" :aria-label="t('game.scenesPanel.tooltipNewMap')" @click="onCreateMap">
        <q-icon name="mdi-plus" size="18px" />{{ t('game.scenesPanel.btnNewMap') }}
      </button>
      <button type="button" class="mp-icon" :aria-label="t('game.scenesPanel.tooltipExportImport')" @click="onExportImport">
        <q-icon name="mdi-swap-vertical" size="18px" />
        <q-tooltip class="sg-pop" anchor="bottom middle" self="top middle" :offset="[0, 6]">{{ t('game.scenesPanel.tooltipExportImport') }}</q-tooltip>
      </button>
    </div>

    <div class="mp-list">
      <div v-if="filteredMaps.length === 0" class="mp-empty">
        <q-icon name="mdi-map-outline" size="36px" class="mp-empty-icon" aria-hidden="true" />
        <p class="mp-empty-title">{{ search ? t('game.scenesPanel.noMatch') : t('game.scenesPanel.emptyTitle') }}</p>
        <p v-if="!search" class="mp-empty-text">{{ t('game.scenesPanel.emptySub') }}</p>
      </div>

      <SceneMapCard v-for="m in filteredMaps" :key="m.id" :map="m" :open="!!expanded[m.id]" @update:open="expanded[m.id] = $event" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { MapStore } from 'src/stores/map';
import SceneMapCard from './SceneMapCard.vue';
import { useScenes } from './useScenes';

/** Maps of the campaign (GM): search, create, export / import, and a card per map. */
const { t } = useI18n();
const mapStore = MapStore();
const { onCreateMap, onExportImport } = useScenes();
const search = ref('');

// Open maps in the list; the map being looked at is always opened (a new map included).
const expanded = ref<Record<string, boolean>>({});
watch(() => mapStore.currentMapId, (id) => { if (id) expanded.value[id] = true; }, { immediate: true });

const filteredMaps = computed(() => {
  const s = search.value.trim().toLowerCase();
  if (!s) return mapStore.maps;
  return mapStore.maps.filter((m) => m.name?.toLowerCase().includes(s));
});
</script>

<style scoped>
.mp {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  color: var(--ink);
}
/* Toolbar (same look as the Actors panel) */
.mp-tools { display: flex; align-items: center; gap: 6px; padding: 10px 12px; border-bottom: 1px solid var(--line-soft); flex-shrink: 0; }
.mp-search {
  flex: 1;
  min-width: 0;
  height: 34px;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 8px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 4px;
  background: rgba(4, 8, 15, 0.6);
  transition: border-color 0.12s;
}
.mp-search:focus-within { border-color: var(--gold); }
.mp-search-icon { color: var(--ink-muted); flex-shrink: 0; }
.mp-search input { flex: 1; min-width: 0; border: 0; outline: none; background: none; color: var(--ink); font: inherit; }
.mp-search input::placeholder { color: var(--ink-muted); }
.mp-search input::-webkit-search-cancel-button { display: none; }
.mp-clear { display: grid; place-items: center; padding: 0; border: 0; background: none; color: var(--ink-muted); cursor: pointer; }
.mp-clear:hover { color: var(--ink); }
.mp-create {
  height: 34px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0 12px 0 8px;
  border: 0;
  border-radius: 4px;
  background: var(--gold);
  color: #111827;
  font-family: var(--font-display);
  font-size: 0.95rem;
  white-space: nowrap;
  box-shadow: 0 3px 0 var(--gold-line);
  cursor: pointer;
  transition: background 0.12s, transform 80ms var(--sg-ease);
}
.mp-create:hover { background: var(--gold-hover); }
.mp-create:active { transform: translateY(2px); box-shadow: 0 1px 0 var(--gold-line); }
.mp-icon {
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border: 1px solid var(--line-soft);
  border-radius: 4px;
  background: var(--night-0);
  color: var(--ink-muted);
  cursor: pointer;
  transition: border-color 0.12s, color 0.12s;
}
.mp-icon:hover { color: var(--gold); border-color: var(--line); }
/* List */
.mp-list { flex: 1; min-height: 0; overflow-y: auto; padding: 10px 10px 12px; display: flex; flex-direction: column; gap: 8px; }
.mp-empty { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 40px 20px; text-align: center; }
.mp-empty-icon { color: var(--gold-line); opacity: 0.7; }
.mp-empty-title { margin: 4px 0 0; font-family: var(--font-display); font-size: 1.15rem; color: var(--ink); }
.mp-empty-text { margin: 0; font-size: 0.75rem; color: var(--ink-muted); }
.mp-search:focus-within, .mp-create:focus-visible, .mp-icon:focus-visible { outline: none; box-shadow: var(--sg-focus); }
</style>
