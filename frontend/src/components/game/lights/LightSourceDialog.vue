<template>
  <q-dialog v-model="open" persistent>
    <div class="seuil-dialog seuil-dialog--narrow light-dialog" role="dialog" :aria-labelledby="titleId">
      <SeuilDialogHead
        :title="isEdit ? $t('game.lightDialog.titleEdit') : $t('game.lightDialog.titleCreate')"
        :subtitle="$t('game.lightDialog.subtitle')"
        icon="mdi-lightbulb-on-outline"
        :title-id="titleId"
        @close="onCancel"
      />

      <div class="seuil-dialog-body">
        <!-- What it looks like on the map: colour, strength and animation (greyed when off) -->
        <div class="ld-preview">
          <LightAnimationPreview
            :color="form.colorHex" :animation="form.animation"
            :speed="form.animationSpeed" :strength="form.animationIntensity"
            :intensity="form.intensity" :active="form.isActive"
          />
        </div>

        <q-input
          v-model="form.label"
          :label="$t('game.lightDialog.labelInput')"
          outlined dense stack-label clearable autofocus
        >
          <template #prepend><q-icon name="mdi-tag-outline" size="18px" /></template>
        </q-input>

        <div class="form-section">
          <ColorField v-model="form.colorHex" :label="$t('game.lightDialog.colorLabel')" />
          <q-btn
            v-if="previousColor && previousColor !== form.colorHex"
            flat no-caps dense size="sm" icon="mdi-undo-variant"
            :label="$t('game.lightDialog.previousColor')"
            class="ld-prev-color"
            @click="restoreColor"
          >
            <span class="ld-prev-swatch" :style="{ background: previousColor }" aria-hidden="true" />
          </q-btn>
        </div>

        <div class="form-section">
          <span class="field-label">{{ $t('game.lightDialog.rangeLabel') }}</span>
          <div class="slider-row">
            <q-slider v-model="rangeCells" :min="1" :max="30" :step="0.5" class="slider-track" :aria-label="$t('game.lightDialog.rangeLabel')" />
            <span class="slider-val ld-val">{{ rangeCells.toFixed(1) }} {{ $t('game.lightDialog.cellUnit', Math.round(rangeCells)) }}</span>
          </div>
        </div>

        <div class="form-section">
          <span class="field-label">{{ $t('game.lightDialog.intensityLabel') }}</span>
          <div class="slider-row">
            <q-slider v-model="form.intensity" :min="0" :max="2" :step="0.1" class="slider-track" :aria-label="$t('game.lightDialog.intensityLabel')" />
            <span class="slider-val">{{ form.intensity.toFixed(1) }}</span>
          </div>
        </div>

        <div class="form-section">
          <span class="field-label">{{ $t('game.lightDialog.animationLabel') }}</span>
          <div class="ld-anims" role="radiogroup" :aria-label="$t('game.lightDialog.animationLabel')">
            <button
              v-for="a in ANIMATIONS"
              :key="a.value"
              type="button"
              role="radio"
              class="ld-anim"
              :class="{ 'ld-anim--on': form.animation === a.value }"
              :aria-checked="form.animation === a.value"
              @click="pickAnimation(a.value)"
            >{{ a.label }}</button>
          </div>
          <p class="ld-hint">{{ $t('game.lightDialog.presetHint') }}</p>
        </div>

        <template v-if="form.animation !== 'none'">
          <div class="form-section">
            <span class="field-label">{{ $t('character.configDialog.light.animSpeed') }}</span>
            <div class="slider-row">
              <q-slider v-model="form.animationSpeed" :min="0" :max="1" :step="0.05" class="slider-track" :aria-label="$t('character.configDialog.light.animSpeed')" />
              <span class="slider-val">{{ Math.round(form.animationSpeed * 200) }}%</span>
            </div>
          </div>
          <div class="form-section">
            <span class="field-label">{{ $t('character.configDialog.light.animStrength') }}</span>
            <div class="slider-row">
              <q-slider v-model="form.animationIntensity" :min="0" :max="1" :step="0.05" class="slider-track" :aria-label="$t('character.configDialog.light.animStrength')" />
              <span class="slider-val">{{ Math.round(form.animationIntensity * 200) }}%</span>
            </div>
          </div>
        </template>

        <label class="toggle-row">
          <span class="field-label">{{ $t('game.lightDialog.activeLabel') }}</span>
          <q-toggle v-model="form.isActive" dense />
        </label>

        <div v-if="error" class="dialog-error" role="alert">
          <q-icon name="mdi-alert-circle-outline" size="16px" />
          <span>{{ error }}</span>
        </div>
      </div>

      <div class="seuil-dialog-foot">
        <q-btn
          v-if="isEdit"
          flat no-caps
          icon="mdi-delete-outline"
          :label="$t('game.lightDialog.deleteBtn')"
          :disable="saving"
          class="ld-delete"
          @click="onDelete"
        />
        <span class="ld-spacer" />
        <q-btn flat no-caps class="seuil-dialog-cancel" :label="$t('common.cancel')" :disable="saving" @click="onCancel" />
        <q-btn
          unelevated no-caps
          class="seuil-dialog-ok"
          :label="isEdit ? $t('game.lightDialog.saveBtn') : $t('game.lightDialog.createBtn')"
          :icon="isEdit ? 'mdi-content-save-outline' : 'mdi-plus'"
          :loading="saving"
          @click="onSubmit"
        />
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, computed, watch, onBeforeUnmount } from 'vue';
import { useI18n } from 'vue-i18n';
import type { LightSourceDto } from 'src/interfaces/api/map/lightSourceDto';
import { LightSourceStore } from 'src/stores/lightSource';
import { useQuasar } from 'quasar';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';
import ConfirmDeleteDialog from 'src/components/form/ConfirmDeleteDialog.vue';
import LightAnimationPreview from 'src/components/game/lights/LightAnimationPreview.vue';
import ColorField from 'src/components/form/ColorField.vue';
import { LIGHT_ANIMATIONS, LIGHT_PRESETS, type LightAnimation } from 'src/pixi/lightAnimations';
import { PLACED_LIGHT_UNIT_PX } from 'src/pixi/lightUnits';
import { apiErrorMessage } from 'src/plugin/apiError';

const { t } = useI18n();
const $q = useQuasar();
const titleId = `ld-${Math.random().toString(36).slice(2, 8)}`;

type AnimationType = LightAnimation;

const ANIMATIONS = computed<{ value: AnimationType; label: string }[]>(() =>
  LIGHT_ANIMATIONS.map((value) => ({
    value,
    label: t(`character.configDialog.light.anim${value.charAt(0).toUpperCase()}${value.slice(1)}`),
  })),
);

const open = defineModel<boolean>({ default: false });

const props = defineProps<{
  stageId: string;
  light?: LightSourceDto | null;
  initialPos?: { x: number; y: number };
  gridSize?: number;
}>();

const rangeCells = computed({
  get: () => Math.round((form.value.rangeMeters * PLACED_LIGHT_UNIT_PX / (props.gridSize ?? 64)) * 10) / 10,
  set: (v: number) => { form.value.rangeMeters = v * (props.gridSize ?? 64) / PLACED_LIGHT_UNIT_PX; },
});

const emit = defineEmits<{
  created: [light: LightSourceDto];
  updated: [light: LightSourceDto];
  deleted: [lightId: string];
}>();

const lightStore = LightSourceStore();
const error = ref('');
let confirming = false;

// `persistent` swallows Escape: close by hand (not while a confirmation is open on top).
function onEscapeKey(e: KeyboardEvent) {
  if (e.key !== 'Escape' || !open.value || confirming || saving.value) return;
  e.preventDefault();
  e.stopPropagation();
  onCancel();
}
watch(open, (isOpen) => {
  error.value = '';
  previousColor.value = null;
  if (isOpen) window.addEventListener('keydown', onEscapeKey, true);
  else window.removeEventListener('keydown', onEscapeKey, true);
});
onBeforeUnmount(() => window.removeEventListener('keydown', onEscapeKey, true));
const saving = ref(false);
const isEdit = computed(() => !!props.light);

const form = ref({
  label: '',
  colorHex: '#ffc864',
  rangeMeters: 6,
  intensity: 1,
  animation: 'none' as AnimationType,
  animationSpeed: 0.5,
  animationIntensity: 0.5,
  isActive: true,
});

/** Colour replaced by the last preset, offered back in one click. */
const previousColor = ref<string | null>(null);

/** Picking an animation applies its preset: colour, speed, strength (range and intensity kept). */
function pickAnimation(kind: AnimationType) {
  const preset = LIGHT_PRESETS[kind];
  if (preset.color && preset.color !== form.value.colorHex) {
    previousColor.value ??= form.value.colorHex;
    form.value.colorHex = preset.color;
  }
  form.value.animation = kind;
  form.value.animationSpeed = preset.speed;
  form.value.animationIntensity = preset.strength;
}

function restoreColor() {
  if (previousColor.value) form.value.colorHex = previousColor.value;
  previousColor.value = null;
}

watch(
  () => props.light,
  (light) => {
    previousColor.value = null;
    if (light) {
      form.value = {
        label: light.label ?? '',
        colorHex: light.colorHex,
        rangeMeters: light.rangeMeters,
        intensity: light.intensity,
        animation: light.animation,
        animationSpeed: light.animationSpeed ?? 0.5,
        animationIntensity: light.animationIntensity ?? 0.5,
        isActive: light.isActive,
      };
    } else {
      resetForm();
    }
  },
  { immediate: true },
);

function resetForm() {
  form.value = {
    label: '', colorHex: '#ffc864', rangeMeters: 6, intensity: 1,
    animation: 'none' as AnimationType, animationSpeed: 0.5, animationIntensity: 0.5, isActive: true,
  };
}

async function onSubmit() {
  saving.value = true;
  error.value = '';
  try {
    if (isEdit.value && props.light) {
      await lightStore.updateLight(props.stageId, props.light.id, {
        ...(form.value.label ? { label: form.value.label } : {}),
        colorHex: form.value.colorHex,
        rangeMeters: form.value.rangeMeters,
        intensity: form.value.intensity,
        animation: form.value.animation,
        animationSpeed: form.value.animationSpeed,
        animationIntensity: form.value.animationIntensity,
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
        animationSpeed: form.value.animationSpeed,
        animationIntensity: form.value.animationIntensity,
        isActive: form.value.isActive,
      });
      emit('created', created);
    }
    open.value = false;
  } catch (e) {
    error.value = apiErrorMessage(e);
  } finally {
    saving.value = false;
  }
}

function onDelete() {
  const light = props.light;
  if (!light) return;
  confirming = true;
  $q.dialog({
    component: ConfirmDeleteDialog,
    componentProps: {
      title: t('game.lightDialog.deleteTitle'),
      message: light.label ? t('game.lightDialog.deleteMsgNamed', { name: light.label }) : t('game.lightDialog.deleteMsg'),
      confirmLabel: t('game.lightDialog.deleteBtn'),
    },
  }).onOk(() => {
    void (async () => {
      saving.value = true;
      error.value = '';
      try {
        await lightStore.deleteLight(props.stageId, light.id);
        emit('deleted', light.id);
        open.value = false;
      } catch (e) {
        error.value = apiErrorMessage(e);
      } finally {
        saving.value = false;
      }
    })();
  }).onDismiss(() => { confirming = false; });
}

function onCancel() {
  resetForm();
  previousColor.value = null;
  open.value = false;
}
</script>

<style scoped lang="scss">
@use '../../map/stage-config/stage-form.scss';

.ld-preview { display: flex; justify-content: center; }

.ld-prev-color { align-self: flex-start; margin-top: 4px; color: var(--sd-ink-muted); }
.ld-prev-swatch { display: inline-block; width: 12px; height: 12px; margin-left: 6px; border-radius: 3px; border: 1px solid rgba(255, 255, 255, 0.25); }
.ld-hint { margin: 6px 0 0; font-size: 0.75rem; color: var(--sd-ink-muted); }
.ld-val { width: auto; min-width: 64px; }

.ld-anims { display: flex; flex-wrap: wrap; gap: 6px; }
.ld-anim {
  height: 30px;
  padding: 0 10px;
  border: 1px solid var(--sd-line-soft);
  border-radius: 4px;
  background: rgba(4, 8, 15, 0.6);
  color: var(--sd-ink-muted);
  font: inherit;
  font-size: 0.75rem;
  cursor: pointer;
  transition: color 0.12s, border-color 0.12s;

  &:hover { color: var(--sd-ink); border-color: rgba(253, 200, 0, 0.45); }
  &.ld-anim--on { color: var(--sd-gold); border-color: var(--sd-gold); }
  &:focus-visible { outline: 2px solid var(--sd-gold); outline-offset: 2px; }
}
.toggle-row { cursor: pointer; }

.ld-spacer { flex: 1; }
.seuil-dialog .ld-delete { min-height: 40px; color: #F87171 !important; }
.seuil-dialog .ld-delete:hover { color: #FCA5A5 !important; }
</style>
