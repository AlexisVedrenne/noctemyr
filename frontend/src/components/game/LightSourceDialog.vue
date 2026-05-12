<template>
  <q-dialog v-model="open" persistent>
    <q-card dark style="min-width:360px;max-width:440px;width:100%">
      <q-card-section class="row items-center justify-between q-pb-none">
        <div class="text-subtitle1 text-accent">
          {{ isEdit ? 'Modifier la source lumineuse' : 'Nouvelle source lumineuse' }}
        </div>
        <q-btn flat round dense icon="close" color="grey-6" @click="onCancel" />
      </q-card-section>

      <q-separator dark class="q-mt-sm" />

      <q-card-section class="q-gutter-sm">
        <q-input v-model="form.label" label="Label (optionnel)" dense outlined dark color="accent" clearable />

        <div class="row items-center q-gutter-sm">
          <q-input v-model="form.colorHex" label="Couleur" dense outlined dark color="accent" style="flex:1">
            <template #prepend>
              <div :style="{ width:'20px', height:'20px', borderRadius:'4px', background: form.colorHex, border: '1px solid rgba(255,255,255,0.2)' }" />
            </template>
          </q-input>
          <input type="color" v-model="form.colorHex" style="width:38px;height:38px;border:none;background:none;cursor:pointer;border-radius:4px;padding:2px" />
        </div>

        <div>
          <div class="field-label q-mb-xs">Portée : {{ rangeCells.toFixed(1) }} case{{ rangeCells >= 2 ? 's' : '' }}</div>
          <q-slider v-model="rangeCells" :min="1" :max="30" :step="0.5" dark color="accent" />
        </div>

        <div>
          <div class="field-label q-mb-xs">Intensité : {{ form.intensity.toFixed(1) }}</div>
          <q-slider v-model="form.intensity" :min="0" :max="2" :step="0.1" dark color="amber-6" />
        </div>

        <div>
          <div class="field-label q-mb-xs">Animation</div>
          <div class="row q-gutter-xs">
            <q-btn
              v-for="a in ANIMATIONS"
              :key="a.value"
              dense no-caps size="sm"
              :color="form.animation === a.value ? 'accent' : 'grey-8'"
              :outline="form.animation !== a.value"
              :label="a.label"
              @click="form.animation = a.value"
            />
          </div>
        </div>

        <div class="row items-center justify-between q-pt-xs">
          <span class="field-label">Active</span>
          <q-toggle v-model="form.isActive" color="accent" dense />
        </div>
      </q-card-section>

      <q-card-actions align="right" class="q-px-md q-pb-md">
        <q-btn v-if="isEdit" flat icon="delete" color="negative" no-caps label="Supprimer" :loading="saving" @click="onDelete" />
        <q-space />
        <q-btn flat label="Annuler" color="grey-6" no-caps :disable="saving" @click="onCancel" />
        <q-btn
          :label="isEdit ? 'Enregistrer' : 'Créer'"
          :icon="isEdit ? 'save' : 'add'"
          color="primary" no-caps :loading="saving"
          @click="onSubmit"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import type { LightSourceDto } from 'src/interfaces/api/map/lightSourceDto';
import { LightSourceStore } from 'src/stores/lightSource';

const PPM = 50;

const ANIMATIONS = [
  { value: 'none',  label: 'Aucune' },
  { value: 'torch', label: 'Torche' },
  { value: 'pulse', label: 'Pulse'  },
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
  animation: 'none' as 'none' | 'torch' | 'pulse',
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

<style scoped>
.field-label {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: #9a8878;
}
</style>
