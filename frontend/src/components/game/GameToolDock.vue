<template>
  <div class="tool-dock">
    <div v-if="mapStore.currentStage?.dayNightEnabled" class="ambiance-panel">
      <div class="section-label">Cycle jour / nuit</div>
      <div class="row items-center q-gutter-xs q-mb-xs">
        <q-icon :name="timeIcon" size="16px" color="amber-6" />
        <span class="time-label">{{ formatTime(localTime) }}</span>
      </div>
      <q-slider
        :model-value="localTime"
        :min="0"
        :max="24"
        :step="0.25"
        dark
        color="amber-6"
        class="q-mb-xs"
        @update:model-value="onSliderChange"
      />
      <div class="time-btns">
        <q-btn dense flat no-caps size="sm" color="grey-5" label="−1h" @click="adjustTime(-1)" />
        <q-btn dense flat no-caps size="sm" color="grey-5" label="−15m" @click="adjustTime(-0.25)" />
        <q-btn dense flat no-caps size="sm" color="grey-5" label="+15m" @click="adjustTime(0.25)" />
        <q-btn dense flat no-caps size="sm" color="grey-5" label="+1h" @click="adjustTime(1)" />
      </div>
    </div>
    <div class="tool-btns">
      <q-btn round dense flat size="sm" icon="pan_tool" color="accent" />
      <q-btn round dense flat size="sm" icon="mdi-ruler" color="accent" />
      <q-btn round dense flat size="sm" icon="brush" color="accent" />
      <q-btn round dense flat size="sm" icon="place" color="accent" />
      <div class="dock-sep" />
      <q-fab
        v-if="isMJ && isPreparation"
        round
        dense
        flat
        icon="mdi-home-city"
        color="accent"
        direction="right"
      >
        <q-fab-action
          :color="wallMode === 'select' ? 'cyan-4' : 'secondary'"
          icon="mdi-cursor-default"
          @click="emit('setWallMode', 'select')"
        >
          <q-tooltip>Sélectionner / déplacer des murs</q-tooltip>
        </q-fab-action>
        <q-fab-action
          :color="wallMode === 'solid' ? 'red-6' : 'secondary'"
          icon="mdi-wall"
          @click="emit('setWallMode', 'solid')"
        >
          <q-tooltip>Mur plein (bloque vision + lumière)</q-tooltip>
        </q-fab-action>
        <q-fab-action
          :color="wallMode === 'invisible' ? 'grey-5' : 'secondary'"
          icon="mdi-square-outline"
          @click="emit('setWallMode', 'invisible')"
        >
          <q-tooltip>Mur invisible</q-tooltip>
        </q-fab-action>
        <q-fab-action
          :color="wallMode === 'door' ? 'yellow-6' : 'secondary'"
          icon="mdi-door"
          @click="emit('setWallMode', 'door')"
        >
          <q-tooltip>Porte</q-tooltip>
        </q-fab-action>
        <q-fab-action
          :color="wallMode === 'window' ? 'light-blue-4' : 'secondary'"
          icon="mdi-window-closed-variant"
          @click="emit('setWallMode', 'window')"
        >
          <q-tooltip>Fenêtre (laisse passer la lumière)</q-tooltip>
        </q-fab-action>
        <q-fab-action
          v-if="isMJ && isPreparation"
          icon="mdi-door-open"
          :color="addingPortal ? 'cyan-4' : 'secondary'"
          @click="emit('togglePortal')"
        >
          <q-tooltip>{{ addingPortal ? 'Annuler placement' : 'Placer un portail' }}</q-tooltip>
        </q-fab-action>
      </q-fab>

      <q-fab
        v-if="isMJ"
        round
        dense
        flat
        icon="mdi-post-lamp"
        color="accent"
        direction="down"
      >
        <q-fab-action
          :color="placingLight ? 'yellow-6' : 'secondary'"
          icon="mdi-lightbulb-on"
          @click="emit('toggleLightPlacement')"
        >
          <q-tooltip>{{ placingLight ? 'Annuler placement' : 'Placer la lumière' }}</q-tooltip>
        </q-fab-action>
      </q-fab>
    </div>
  </div>
</template>


<script setup lang="ts">
import type { WallEditorMode } from 'src/interfaces/api/map/wallDto';
import { MapStore } from 'src/stores/map';
import { ref, computed, watch } from 'vue';
import { api } from 'src/boot/axios';

const mapStore = MapStore();
const localTime = ref(mapStore.currentStage?.timeOfDay ?? 12);
watch(
  () => mapStore.currentStage?.timeOfDay,
  (t) => {
    if (t !== undefined) localTime.value = t;
  },
);
const timeIcon = computed(() => {
  const h = localTime.value;
  if (h >= 6 && h < 8) return 'mdi-weather-sunset-up';
  if (h >= 8 && h < 17) return 'wb_sunny';
  if (h >= 17 && h < 20) return 'mdi-weather-sunset-down';
  return 'dark_mode';
});

let timeDebounce: ReturnType<typeof setTimeout> | null = null;

defineProps<{
  isMJ: boolean;
  isPreparation: boolean;
  addingPortal: boolean;
  wallMode?: WallEditorMode | null;
  placingLight?: boolean;
}>();

const emit = defineEmits<{
  togglePortal: [];
  setWallMode: [type: WallEditorMode];
  toggleLightPlacement: [];
}>();

function onSliderChange(v: number | null) {
  if (v === null) return;
  localTime.value = v;
  const stageId = mapStore.currentStage?.id;
  if (!stageId) return;
  mapStore.patchStageTimeOfDay(stageId, v);
  if (timeDebounce) clearTimeout(timeDebounce);
  timeDebounce = setTimeout(() => {
    void api.put(`map/stage/${stageId}/time`, { timeOfDay: v });
    timeDebounce = null;
  }, 400);
}

function adjustTime(delta: number) {
  const raw = localTime.value + delta;
  const clamped = Math.max(0, Math.min(24, raw));
  onSliderChange(clamped);
}

function formatTime(h: number): string {
  const hours = Math.floor(h) % 24;
  const mins = Math.round((h % 1) * 60);
  return `${String(hours).padStart(2, '0')}h${String(mins).padStart(2, '0')}`;
}
</script>
