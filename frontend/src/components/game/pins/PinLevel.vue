<template>
  <section class="pp-level" :class="{ 'pp-level--here': level.isCurrent }">
    <button
      v-if="headed"
      type="button"
      class="pp-level-head"
      :aria-expanded="isOpen(levelKey(level.stageId))"
      @click="emit('toggle', levelKey(level.stageId))"
    >
      <q-icon name="mdi-layers-outline" size="16px" class="pp-folder-icon" />
      <span class="pp-level-name">
        <span class="pp-level-map">{{ level.mapName }}</span>
        <span class="pp-level-sep" aria-hidden="true">›</span>
        <span>{{ level.levelName }}</span>
      </span>
      <span v-if="level.isCurrent" class="pp-here">{{ t('game.pinsPanel.here') }}</span>
      <span class="pp-count">{{ level.count }}</span>
      <q-icon name="mdi-chevron-down" size="18px" class="pp-chevron" :class="{ 'pp-chevron--open': isOpen(levelKey(level.stageId)) }" />
    </button>

    <template v-if="!headed || isOpen(levelKey(level.stageId))">
      <section v-for="group in level.folders" :key="group.key" class="pp-group" :class="{ 'pp-group--folder': !!group.folder }">
        <button
          v-if="group.folder"
          type="button"
          class="pp-folder"
          :aria-expanded="isOpen(group.key)"
          @click="emit('toggle', group.key)"
        >
          <q-icon :name="isOpen(group.key) ? 'mdi-folder-open-outline' : 'mdi-folder-outline'" size="16px" class="pp-folder-icon" />
          <span class="pp-folder-name">{{ group.folder }}</span>
          <span class="pp-count">{{ group.pins.length }}</span>
          <q-icon name="mdi-chevron-down" size="18px" class="pp-chevron" :class="{ 'pp-chevron--open': isOpen(group.key) }" />
        </button>

        <ul v-if="!group.folder || isOpen(group.key)" class="pp-pins">
          <PinRow
            v-for="pin in group.pins"
            :key="pin.id"
            :pin="pin"
            :levelName="level.levelName"
            :isCurrentLevel="level.isCurrent"
            :isMJ="isMJ"
            @open="emit('open', pin)"
            @read="emit('read', pin)"
            @edit="emit('edit', pin)"
          />
        </ul>
      </section>
    </template>
  </section>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import type { MapPinDto } from 'src/interfaces/api/map/mapPinDto';
import PinRow from './PinRow.vue';
import { levelKey } from './usePinFolding';
import type { LevelGroup } from './usePinGroups';

/** Pins of one level: its heading (map › level), then its folders. */
const props = defineProps<{ level: LevelGroup; headed: boolean; collapsed: Set<string>; isMJ: boolean }>();
const emit = defineEmits<{ toggle: [key: string]; open: [pin: MapPinDto]; read: [pin: MapPinDto]; edit: [pin: MapPinDto] }>();

const { t } = useI18n();
const isOpen = (key: string) => !props.collapsed.has(key);
</script>

<style scoped>
.pp-group--folder { border: 1px solid var(--line-soft); border-radius: 6px; background: rgba(4, 8, 15, 0.45); overflow: hidden; }
.pp-folder {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 38px;
  padding: 0 8px 0 10px;
  border: 0;
  background: none;
  color: var(--ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.pp-folder:hover { background: rgba(255, 255, 255, 0.03); }
.pp-folder:focus-visible { outline: 2px solid var(--gold); outline-offset: -2px; }
.pp-folder-icon { color: var(--gold); flex-shrink: 0; }
.pp-folder-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: var(--font-display); font-size: 0.95rem; }
.pp-count { min-width: 20px; padding: 0 6px; border-radius: 10px; background: var(--night-2); color: var(--ink-muted); font-size: 0.6875rem; text-align: center; }
.pp-chevron { color: var(--ink-muted); transition: transform var(--sg-quick) var(--sg-ease); transform: rotate(-90deg); }
.pp-chevron--open { transform: none; }
.pp-pins { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
/* One block per level: map › level heading, its folders and pins below */
.pp-level { display: flex; flex-direction: column; gap: 8px; }
.pp-level + .pp-level { margin-top: 6px; padding-top: 10px; border-top: 1px solid var(--line-soft); }
.pp-level-head {
  display: flex; align-items: center; gap: 8px; width: 100%;
  padding: 4px 2px; border: 0; background: none; color: var(--ink);
  font: inherit; text-align: left; cursor: pointer; border-radius: 4px;
}
.pp-level-head:hover .pp-level-name { color: var(--gold); }
.pp-level-head:focus-visible { outline: 2px solid var(--gold); outline-offset: 2px; }
.pp-level-name { flex: 1; min-width: 0; display: flex; align-items: baseline; gap: 6px; overflow: hidden; white-space: nowrap; font-family: var(--font-display); font-size: 1rem; transition: color var(--sg-quick) var(--sg-ease); }
.pp-level-name > span { overflow: hidden; text-overflow: ellipsis; }
.pp-level-map { color: var(--ink-muted); flex-shrink: 1; }
.pp-level-sep { color: var(--ink-muted); flex-shrink: 0; }
.pp-here { flex-shrink: 0; padding: 1px 8px; border: 1px solid var(--gold-line); border-radius: 999px; color: var(--gold); font-size: 0.6875rem; }
.pp-group--folder .pp-pins { border-top: 1px solid var(--line-soft); }
</style>
