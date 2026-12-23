<template>
  <q-page class="seuil-list-page">
    <header class="seuil-head">
      <div class="seuil-head-title">
        <p class="seuil-kicker">{{ t('world.page.eyebrow') }}</p>
        <h1>{{ t('world.page.heading') }}</h1>
      </div>
      <q-input
        v-model="search"
        dense
        outlined
        dark
        clearable
        class="seuil-search"
        :placeholder="t('home.search.placeholder')"
        :aria-label="t('world.page.searchLabel')"
      >
        <template #prepend><q-icon name="mdi-magnify" /></template>
      </q-input>
      <q-btn unelevated no-caps color="primary" icon="mdi-plus" class="seuil-gleam seuil-head-btn" :label="t('world.page.createBtn')" @click="createWorld()" />
    </header>

    <div class="seuil-filters">
      <div class="seuil-pills" role="group" :aria-label="t('world.page.filter')">
        <button
          v-for="f in FILTERS"
          :key="f"
          type="button"
          class="seuil-pill"
          :aria-pressed="filter === f"
          @click="pickFilter(f)"
        >
          {{ t(`world.page.filters.${f}`) }}
          <span class="seuil-count">{{ countOf(f) }}</span>
        </button>
      </div>
    </div>

    <div ref="grid">
      <div v-if="shown.length" :key="filter" class="worlds">
        <WorldTile
          v-for="(w, i) in shown"
          :key="w.id"
          :world="w"
          manage
          class="world-in"
          :style="{ '--i': Math.min(i, 8) }"
          @edit="onEdit(w.id)"
          @delete="removeWorld(w.id, w.name)"
        />
      </div>
    </div>

    <!-- Nothing matches the search or the filter: say it, offer to clear. -->
    <div v-if="!shown.length && worlds.length" class="seuil-list-empty">
      <p>{{ t('world.page.noMatch') }}</p>
      <q-btn flat no-caps :label="t('campaign.page.clearFilters')" @click="clearFilters" />
    </div>
    <!-- No world at all. -->
    <div v-else-if="!worlds.length" class="seuil-list-empty">
      <p>{{ t('world.page.emptyText') }}</p>
      <p class="hint">{{ t('world.page.emptyHint') }}</p>
      <q-btn unelevated no-caps color="primary" icon="mdi-plus" :label="t('world.page.createFirstBtn')" @click="createWorld()" />
      <p class="hint join-hint"><q-icon name="mdi-link-variant" size="16px" />{{ t('home.joinHint') }}</p>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import WorldTile from 'src/components/worlds/WorldTile.vue';
import { WorldStore } from 'src/stores/world';
import { useWorlds, type HomeWorld } from 'src/composables/worlds/useWorlds';
import { useWorldActions } from 'src/composables/worlds/useWorldActions';
import { useTilt } from 'src/composables/ui/useTilt';
import { useAmbianceSound } from 'src/ambiances/useAmbianceSound';
import { fold } from 'src/components/home/homeModel';

type WorldFilter = 'all' | 'owned' | 'shared';
const FILTERS: WorldFilter[] = ['all', 'owned', 'shared'];

const { t } = useI18n();
const worldStore = WorldStore();
const { worlds } = useWorlds();
const { createWorld, editWorld, removeWorld } = useWorldActions();
const { play } = useAmbianceSound();

const grid = ref<HTMLElement | null>(null);
useTilt(grid);

const filter = ref<WorldFilter>('all');
const search = ref<string | null>('');

/** Name or description, accents ignored. */
const matching = computed(() => {
  const q = fold((search.value ?? '').trim());
  return q ? worlds.value.filter((w) => fold(`${w.name} ${w.description}`).includes(q)) : worlds.value;
});
const keep = (f: WorldFilter) => (w: HomeWorld) => f === 'all' || (f === 'owned') === w.owned;
const shown = computed(() => matching.value.filter(keep(filter.value)));
const countOf = (f: WorldFilter) => matching.value.filter(keep(f)).length;

function pickFilter(f: WorldFilter) {
  if (filter.value === f) return;
  play('tick');
  filter.value = f;
}

function clearFilters() {
  search.value = '';
  filter.value = 'all';
}

/** The form edits the world as the store holds it (cover included). */
function onEdit(id: string) {
  const world = worldStore.ownedWorlds.find((w) => w.id === id);
  if (world) editWorld(world);
}
</script>

<style scoped>
.worlds { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 24px; }
.world-in { animation: worlds-in 0.5s var(--ease-out) backwards; animation-delay: calc(var(--i) * 50ms); }
@keyframes worlds-in { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
.join-hint { display: inline-flex; align-items: center; gap: 8px; }

@media (max-width: 1200px) {
  .worlds { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 760px) {
  .worlds { grid-template-columns: 1fr; }
}
</style>
