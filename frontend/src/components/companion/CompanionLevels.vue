<!-- Levels: the GM sends the players somewhere (creating and setting up maps stays on a computer). -->
<template>
  <div class="cmp-levels">
    <div v-for="m in maps" :key="m.id" class="cmp-map">
      <h3 class="cmp-map-name">{{ m.name }}</h3>
      <div v-for="s in m.stages" :key="s.id" class="cmp-level" :class="{ 'cmp-level--here': s.id === map.activatedStageId }">
        <q-icon name="mdi-layers-outline" size="18px" />
        <span class="cmp-level-name">{{ s.name }}</span>
        <span v-if="s.id === map.activatedStageId" class="cmp-here">{{ t('game.toolbar.playersHere') }}</span>
        <button v-else type="button" class="cmp-send" :disabled="sending" @click="sendPlayers(m.id, s.id, s.level ?? 0)">
          {{ t('game.toolbar.sendPlayersHere') }}
        </button>
      </div>
    </div>
    <div v-if="!maps.length" class="cmp-empty">
      <q-icon name="mdi-map-outline" size="44px" />
      <p class="cmp-empty-title">{{ t('game.companion.noMaps') }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { MapStore } from 'src/stores/map';

const { t } = useI18n();
const map = MapStore();

// Maps in their order, levels from the top floor down (as on the computer).
const maps = computed(() => map.maps.map((m) => ({
  id: m.id,
  name: m.name,
  stages: [...(m.stages ?? [])].sort((a, b) => (b.level ?? 0) - (a.level ?? 0)),
})));
const sending = ref(false);
async function sendPlayers(mapId: string, levelId: string, level: number) {
  sending.value = true;
  try {
    await map.activateStageForAll(levelId);
    // The GM follows: a fight started from here takes place on that level.
    map.$patch({ currentMapId: mapId, currentStageLevel: level });
  } finally {
    sending.value = false;
  }
}
</script>

<style scoped lang="scss">
@use './companion';

.cmp-levels { padding: 12px 12px 84px; }
.cmp-map { margin-bottom: 18px; }
.cmp-map-name { margin: 0 0 8px; font-family: var(--font-display); font-weight: 400; font-size: 1.1rem; color: var(--ink); }
.cmp-level {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 56px;
  padding: 6px 6px 6px 12px;
  margin-bottom: 6px;
  border: 1px solid var(--line-soft);
  border-radius: 10px;
  background: var(--night-1);
  .q-icon { color: var(--gold); flex-shrink: 0; }
}
.cmp-level--here { border-color: var(--gold); }
.cmp-level-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cmp-here {
  padding: 4px 10px;
  border-radius: 4px;
  background: var(--gold);
  color: #111827;
  font-family: var(--font-mono);
  font-size: 0.6875rem;
  text-transform: uppercase;
  white-space: nowrap;
}
.cmp-send {
  min-height: 44px;
  padding: 0 12px;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: var(--night-0);
  color: var(--ink);
  font-family: var(--font-mono);
  font-size: 0.75rem;
  cursor: pointer;
  &:disabled { opacity: 0.5; }
  &:focus-visible { outline: none; box-shadow: var(--sg-focus); }
}
</style>
