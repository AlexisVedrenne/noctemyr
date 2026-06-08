<template>
  <q-dialog v-model="open">
    <div class="wall-sound-dialog">
      <div class="header-bar" />

      <div class="dialog-header">
        <div class="header-icon">
          <q-icon :name="wall?.type === 'window' ? 'mdi-window-closed-variant' : 'mdi-door'" size="16px" />
        </div>
        <div class="header-title">Son — {{ wall?.type === 'window' ? 'Fenêtre' : 'Porte' }}</div>
        <q-btn flat round dense icon="mdi-close" color="white" size="sm" @click="open = false" />
      </div>

      <div class="dialog-body">
        <div class="preset-grid">
          <button
            v-for="preset in SOUND_PRESETS"
            :key="String(preset.value)"
            class="preset-btn"
            :class="{ 'preset-btn--active': (wall?.soundPreset ?? null) === preset.value }"
            @click="select(preset.value)"
          >
            <q-icon
              :name="preset.value ? 'mdi-volume-high' : 'mdi-volume-off'"
              size="18px"
              :class="preset.value ? 'icon--teal' : 'icon--grey'"
            />
            <span>{{ preset.label }}</span>
          </button>
        </div>
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { WallDto } from 'src/interfaces/api/map/wallDto';

const props = defineProps<{
  modelValue: boolean;
  wall: WallDto | null;
}>();

const emit = defineEmits<{
  'update:modelValue': [val: boolean];
  updateSound: [wallId: string, preset: string | null];
}>();

const open = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v),
});

const SOUND_PRESETS = [
  { value: null, label: 'Aucun' },
  { value: 'wood', label: 'Bois' },
  { value: 'metal', label: 'Métal' },
  { value: 'stone', label: 'Pierre' },
  { value: 'magic', label: 'Magique' },
  { value: 'cell', label: 'Cellule' },
];

function select(preset: string | null): void {
  if (!props.wall) return;
  emit('updateSound', props.wall.id, preset);
  open.value = false;
}
</script>

<style scoped lang="scss">
.wall-sound-dialog {
  background: #1a1a2e;
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 12px;
  overflow: hidden;
  min-width: 260px;
}

.header-bar {
  height: 3px;
  background: linear-gradient(90deg, #26a69a, #00bcd4);
}

.dialog-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px 16px 12px;
  border-bottom: 1px solid rgba(255,255,255,0.07);

  .header-icon {
    width: 28px;
    height: 28px;
    background: rgba(38, 166, 154, 0.15);
    border-radius: 6px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #26a69a;
  }

  .header-title {
    flex: 1;
    font-size: 13px;
    font-weight: 600;
    color: #e0e0e0;
    letter-spacing: 0.02em;
  }
}

.dialog-body {
  padding: 12px;
}

.preset-grid {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.preset-btn {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px 12px;
  background: rgba(255,255,255,0.03);
  border: 1px solid transparent;
  border-radius: 6px;
  color: #b0b0b0;
  font-size: 13px;
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s, color 0.15s;

  &:hover {
    background: rgba(255,255,255,0.07);
    color: #e0e0e0;
  }

  &--active {
    background: rgba(38, 166, 154, 0.12);
    border-color: rgba(38, 166, 154, 0.4);
    color: #26a69a;
  }
}

.icon--teal { color: #26a69a; }
.icon--grey { color: #666; }
</style>
