<template>
  <q-dialog v-model="open" persistent>
    <div class="light-dialog">
      <div class="header-bar" />

      <div class="dialog-header">
        <div class="header-icon">
          <q-icon name="mdi-lightbulb-on-outline" size="16px" />
        </div>
        <div class="header-title">
          {{ isEdit ? 'Modifier la source' : 'Nouvelle source lumineuse' }}
        </div>
        <q-btn flat round dense icon="mdi-close" color="white" size="sm" @click="onCancel" />
      </div>

      <div class="dialog-body">
        <q-input
          v-model="form.label"
          label="Label (optionnel)"
          outlined dense dark color="primary"
          class="dialog-input"
          clearable
        >
          <template #prepend>
            <q-icon name="mdi-tag-outline" color="primary" size="18px" />
          </template>
        </q-input>

        <div class="color-row">
          <q-input
            v-model="form.colorHex"
            label="Couleur"
            outlined dense dark color="primary"
            class="dialog-input color-input"
          >
            <template #prepend>
              <div class="color-swatch" :style="{ background: form.colorHex }" />
            </template>
          </q-input>
          <input type="color" v-model="form.colorHex" class="color-picker" />
        </div>

        <div class="field-group">
          <div class="field-label">Portée — {{ rangeCells.toFixed(1) }} case{{ rangeCells >= 2 ? 's' : '' }}</div>
          <q-slider v-model="rangeCells" :min="1" :max="30" :step="0.5" dark color="primary" />
        </div>

        <div class="field-group">
          <div class="field-label">Intensité — {{ form.intensity.toFixed(1) }}</div>
          <q-slider v-model="form.intensity" :min="0" :max="2" :step="0.1" dark color="secondary" />
        </div>

        <div class="field-group">
          <div class="field-label">Animation</div>
          <div class="anim-chips">
            <button
              v-for="a in ANIMATIONS"
              :key="a.value"
              class="anim-chip"
              :class="{ active: form.animation === a.value }"
              @click="form.animation = a.value"
            >{{ a.label }}</button>
          </div>
        </div>

        <div class="toggle-row">
          <span class="field-label" style="margin-bottom:0">Active</span>
          <q-toggle v-model="form.isActive" color="primary" dense />
        </div>
      </div>

      <div class="dialog-footer">
        <q-btn
          v-if="isEdit"
          flat icon="mdi-delete-outline"
          no-caps label="Supprimer"
          :loading="saving"
          class="btn-delete"
          @click="onDelete"
        />
        <div style="flex:1" />
        <button class="btn-cancel" :disabled="saving" @click="onCancel">Annuler</button>
        <q-btn
          :label="isEdit ? 'Enregistrer' : 'Créer'"
          :icon="isEdit ? 'mdi-content-save-outline' : 'mdi-plus'"
          no-caps :loading="saving"
          class="btn-submit"
          @click="onSubmit"
        />
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import type { LightSourceDto } from 'src/interfaces/api/map/lightSourceDto';
import { LightSourceStore } from 'src/stores/lightSource';

const PPM = 50;

const ANIMATIONS = [
  { value: 'none',      label: 'Aucune'    },
  { value: 'torch',     label: 'Torche'    },
  { value: 'fire',      label: 'Feu'       },
  { value: 'flicker',   label: 'Bougie'    },
  { value: 'pulse',     label: 'Pulse'     },
  { value: 'breathe',   label: 'Souffle'   },
  { value: 'magic',     label: 'Magie'     },
  { value: 'strobe',    label: 'Éclair'    },
  { value: 'emergency', label: 'Alarme'    },
] as const;

const open = defineModel<boolean>({ default: false });

const props = defineProps<{
  stageId: string;
  light?: LightSourceDto | null;
  initialPos?: { x: number; y: number };
  gridSize?: number;
}>();

const rangeCells = computed({
  get: () => Math.round((form.value.rangeMeters * PPM / (props.gridSize ?? 64)) * 10) / 10,
  set: (v: number) => { form.value.rangeMeters = v * (props.gridSize ?? 64) / PPM; },
});

const emit = defineEmits<{
  created: [light: LightSourceDto];
  updated: [light: LightSourceDto];
  deleted: [lightId: string];
}>();

const lightStore = LightSourceStore();
const saving = ref(false);
const isEdit = computed(() => !!props.light);

const form = ref({
  label: '',
  colorHex: '#ffc864',
  rangeMeters: 6,
  intensity: 1,
  animation: 'none' as 'none' | 'torch' | 'fire' | 'flicker' | 'pulse' | 'breathe' | 'magic' | 'strobe' | 'emergency',
  isActive: true,
});

watch(
  () => props.light,
  (light) => {
    if (light) {
      form.value = {
        label: light.label ?? '',
        colorHex: light.colorHex,
        rangeMeters: light.rangeMeters,
        intensity: light.intensity,
        animation: light.animation,
        isActive: light.isActive,
      };
    } else {
      resetForm();
    }
  },
  { immediate: true },
);

function resetForm() {
  form.value = { label: '', colorHex: '#ffc864', rangeMeters: 6, intensity: 1, animation: 'none', isActive: true };
}

async function onSubmit() {
  saving.value = true;
  try {
    if (isEdit.value && props.light) {
      await lightStore.updateLight(props.stageId, props.light.id, {
        ...(form.value.label ? { label: form.value.label } : {}),
        colorHex: form.value.colorHex,
        rangeMeters: form.value.rangeMeters,
        intensity: form.value.intensity,
        animation: form.value.animation,
        isActive: form.value.isActive,
      });
      const updated = lightStore.getByStage(props.stageId).find((l) => l.id === props.light!.id);
      if (updated) emit('updated', updated);
    } else {
      const pos = props.initialPos ?? { x: 0, y: 0 };
      const created = await lightStore.createLight(props.stageId, {
        positionX: pos.x,
        positionY: pos.y,
        ...(form.value.label ? { label: form.value.label } : {}),
        colorHex: form.value.colorHex,
        rangeMeters: form.value.rangeMeters,
        attenuationMeters: 0,
        intensity: form.value.intensity,
        animation: form.value.animation,
        isActive: form.value.isActive,
      });
      emit('created', created);
    }
    open.value = false;
  } finally {
    saving.value = false;
  }
}

async function onDelete() {
  if (!props.light) return;
  saving.value = true;
  try {
    await lightStore.deleteLight(props.stageId, props.light.id);
    emit('deleted', props.light.id);
    open.value = false;
  } finally {
    saving.value = false;
  }
}

function onCancel() {
  resetForm();
  open.value = false;
}
</script>

<style scoped lang="scss">
.light-dialog {
  width: 440px;
  max-width: 96vw;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  background: rgba(20, 17, 56, 0.82);
  backdrop-filter: blur(24px) saturate(1.5);
  -webkit-backdrop-filter: blur(24px) saturate(1.5);
  border: 1px solid rgba(167, 139, 250, 0.18);
  border-radius: 20px;
  box-shadow:
    0 24px 60px rgba(0, 0, 0, 0.42),
    0 0 0 1px rgba(255, 255, 255, 0.06),
    inset 0 1px 0 rgba(255, 255, 255, 0.08);
  overflow: hidden;
  color: #EEF2FF;
}

.header-bar {
  height: 3px;
  background: linear-gradient(90deg, #6366F1 0%, #A78BFA 55%, #F59E0B 100%);
  flex-shrink: 0;
}

.dialog-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 16px 20px;
  background: rgba(99, 102, 241, 0.08);
  border-bottom: 1px solid rgba(167, 139, 250, 0.12);
  flex-shrink: 0;
}

.header-icon {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: rgba(99, 102, 241, 0.15);
  border: 1px solid rgba(167, 139, 250, 0.20);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #A78BFA;
}

.header-title {
  flex: 1;
  font-family: 'Gloock', serif;
  font-size: 1rem;
  color: #EEF2FF;
}

.dialog-body {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.dialog-footer {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px 20px;
  border-top: 1px solid rgba(167, 139, 250, 0.10);
  flex-shrink: 0;
}

.field-label {
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: rgba(165, 180, 252, 0.55);
  margin-bottom: 4px;
}

.field-group {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.color-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.color-input {
  flex: 1;
}

.color-swatch {
  width: 20px;
  height: 20px;
  border-radius: 4px;
  border: 1px solid rgba(255, 255, 255, 0.20);
}

.color-picker {
  width: 38px;
  height: 38px;
  border: 1px solid rgba(167, 139, 250, 0.25);
  background: rgba(255, 255, 255, 0.05);
  cursor: pointer;
  border-radius: 8px;
  padding: 2px;
  flex-shrink: 0;
}

.toggle-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 2px;
}

.anim-chips {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.anim-chip {
  padding: 4px 12px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  border: 1px solid rgba(167, 139, 250, 0.20);
  background: rgba(255, 255, 255, 0.04);
  color: rgba(165, 180, 252, 0.60);
  transition: all 150ms;
  font-family: 'Inter', sans-serif;

  &:hover {
    border-color: rgba(99, 102, 241, 0.50);
    color: #A78BFA;
    background: rgba(99, 102, 241, 0.10);
  }

  &.active {
    background: rgba(99, 102, 241, 0.20);
    border-color: rgba(99, 102, 241, 0.50);
    color: #818CF8;
  }
}

.btn-cancel {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 13px;
  color: rgba(165, 180, 252, 0.55);
  padding: 8px 12px;
  border-radius: 6px;
  transition: color 150ms, background 150ms;
  font-family: 'Inter', sans-serif;

  &:hover {
    color: rgba(165, 180, 252, 0.90);
    background: rgba(255, 255, 255, 0.05);
  }

  &:disabled {
    opacity: 0.40;
    cursor: not-allowed;
  }
}

.btn-delete {
  color: #F87171 !important;
  font-size: 13px !important;
}

.btn-submit {
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%) !important;
  color: #fff !important;
  font-size: 13px !important;
  font-weight: 600 !important;
  padding: 6px 20px !important;
  border-radius: 8px !important;
  box-shadow: 0 4px 14px rgba(99, 102, 241, 0.40) !important;

  &:hover:not([disabled]) {
    box-shadow: 0 6px 18px rgba(99, 102, 241, 0.55) !important;
    transform: translateY(-1px);
  }
}

.dialog-input {
  :deep(.q-field__control) {
    background: rgba(255, 255, 255, 0.05);
    border-radius: 8px;
  }
  :deep(.q-field--outlined .q-field__control:before) {
    border-color: rgba(167, 139, 250, 0.20);
    border-radius: 8px;
  }
  :deep(.q-field--outlined.q-field--focused .q-field__control:after) {
    border-color: rgba(99, 102, 241, 0.55);
    border-radius: 8px;
    box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.12);
  }
  :deep(.q-field__label) { color: rgba(165, 180, 252, 0.55); font-family: 'Inter', sans-serif; }
  :deep(.q-field__native), :deep(.q-field__input) { color: #EEF2FF; font-family: 'Inter', sans-serif; font-size: 14px; }
  :deep(.q-field__native::placeholder) { color: rgba(165, 180, 252, 0.28); }
}
</style>
