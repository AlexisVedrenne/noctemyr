<template>
  <q-dialog ref="dialogRef" no-backdrop-dismiss @hide="onDialogHide">
    <div class="seuil-dialog cond-dialog" role="dialog" :aria-labelledby="titleId">
      <q-form class="seuil-dialog-form" @submit="save">
        <SeuilDialogHead
          :title="props.condition ? t('admin.conditions.dialog.editTitle') : t('admin.conditions.dialog.createTitle')"
          icon="mdi-shield-star-outline"
          :title-id="titleId"
          @close="onDialogCancel"
        />

        <div class="seuil-dialog-body">
          <!-- Live preview: what the token badge will look like -->
          <div class="preview">
            <ConditionBadge
              :icon="iconOk ? form.iconMdi : 'mdi-help'"
              :color="safeColor"
              :animation-type="form.animationType"
              :animation-speed="form.animationSpeed"
              :show-aura="form.showAura"
              :aura-size="form.auraSize"
              live
            />
            <div class="preview-text">
              <div class="preview-label">{{ form.label || t('admin.conditions.dialog.previewEmpty') }}</div>
              <div class="preview-effects">{{ effectsText(form) }}</div>
            </div>
          </div>

          <div class="form-row">
            <q-input
              v-model="form.label"
              :label="t('admin.conditions.dialog.label')"
              outlined dense dark
              maxlength="50"
              :rules="[(v: string) => !!v?.trim() || t('common.required')]"
              hide-bottom-space
              autofocus
              @update:model-value="onLabelInput"
            />
            <q-input
              v-model="form.key"
              :label="t('admin.conditions.dialog.key')"
              outlined dense dark
              maxlength="50"
              :readonly="!!props.condition"
              :hint="props.condition ? t('admin.conditions.dialog.keyLocked') : t('admin.conditions.dialog.keyHint')"
              :rules="[(v: string) => KEY_RE.test(v) || t('admin.conditions.dialog.keyInvalid')]"
              @update:model-value="keyTouched = true"
            />
          </div>

          <!-- Icon: common ones in a grid, any Material Design name typed below -->
          <section class="field-group">
            <h3 :id="`${titleId}-icon`" class="field-label">{{ t('admin.conditions.dialog.icon') }}</h3>
            <div class="icon-grid" role="radiogroup" :aria-labelledby="`${titleId}-icon`">
              <button
                v-for="icon in ICONS"
                :key="icon"
                type="button"
                role="radio"
                class="icon-choice"
                :class="{ 'icon-choice--on': form.iconMdi === icon }"
                :aria-checked="form.iconMdi === icon"
                :aria-label="icon"
                @click="form.iconMdi = icon"
              >
                <q-icon :name="icon" size="20px" />
              </button>
            </div>
            <q-input
              v-model="form.iconMdi"
              :label="t('admin.conditions.dialog.iconOther')"
              outlined dense dark
              :error="!iconOk"
              :error-message="t('admin.conditions.dialog.iconUnknown')"
              :hint="t('admin.conditions.dialog.iconHint')"
            />
          </section>

          <div class="form-row form-row--color">
            <q-input
              v-model="form.color"
              :label="t('admin.conditions.dialog.color')"
              outlined dense dark
              :rules="[(v: string) => COLOR_RE.test(v) || t('admin.conditions.dialog.colorInvalid')]"
              hide-bottom-space
            />
            <input
              type="color"
              :value="safeColor"
              :aria-label="t('admin.conditions.dialog.colorPick')"
              class="color-picker-native"
              @input="form.color = ($event.target as HTMLInputElement).value"
            />
          </div>

          <div class="form-row">
            <q-select
              v-model="form.animationType"
              :options="ANIMATIONS.map((v) => ({ value: v, label: t(`admin.conditions.animation.${v}`) }))"
              emit-value map-options
              :label="t('admin.conditions.dialog.animation')"
              outlined dense dark
            />
            <q-select
              v-model="form.animationSpeed"
              :options="SPEEDS.map((v) => ({ value: v, label: t(`admin.conditions.speed.${v}`) }))"
              emit-value map-options
              :label="t('admin.conditions.dialog.speed')"
              :disable="form.animationType === 'none'"
              outlined dense dark
            />
          </div>

          <div class="form-row form-row--toggle">
            <q-toggle v-model="form.showAura" :label="t('admin.conditions.dialog.aura')" dark />
            <q-select
              v-if="form.showAura"
              v-model="form.auraSize"
              :options="AURAS.map((v) => ({ value: v, label: t(`admin.conditions.aura.${v}`) }))"
              emit-value map-options
              :label="t('admin.conditions.dialog.auraSize')"
              outlined dense dark
            />
          </div>

          <div v-if="errorMsg" class="dialog-error" role="alert">
            <q-icon name="mdi-alert-circle-outline" size="18px" />
            <span>{{ errorMsg }}</span>
          </div>
        </div>

        <div class="seuil-dialog-foot">
          <q-btn flat no-caps class="seuil-dialog-cancel" :label="t('common.cancel')" @click="onDialogCancel" />
          <q-btn type="submit" unelevated no-caps class="seuil-dialog-ok" :label="t('common.save')" :loading="saving" />
        </div>
      </q-form>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { useDialogPluginComponent } from 'quasar';
import { useI18n } from 'vue-i18n';
import { ConditionStore } from 'src/stores/condition';
import { apiErrorMessage } from 'src/plugin/apiError';
import { conditionEffectsText, iconExists, slugifyKey } from 'src/utils/conditionDisplay';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';
import ConditionBadge from 'src/components/admin/ConditionBadge.vue';
import type { ConditionDefinitionDto } from 'src/interfaces/api/map/conditionDefinitionDto';

const props = withDefaults(defineProps<{ condition?: ConditionDefinitionDto | undefined }>(), { condition: undefined });
defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();
const { t } = useI18n();
const conditionStore = ConditionStore();
const titleId = `cond-${Math.random().toString(36).slice(2, 8)}`;

type ConditionForm = Omit<ConditionDefinitionDto, 'id' | 'createdAt' | 'updatedAt' | 'usageCount'>;

// Same lists and patterns as the server (ConditionService.Validate).
const ANIMATIONS = ['none', 'pulse', 'glow', 'shake', 'flash', 'rotate'] as const;
const SPEEDS = ['slow', 'normal', 'fast'] as const;
const AURAS = ['small', 'medium', 'large'] as const;
const KEY_RE = /^[a-z0-9][a-z0-9_-]{0,49}$/;
const COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const ICONS = [
  'mdi-skull', 'mdi-skull-crossbones', 'mdi-fire', 'mdi-snowflake', 'mdi-water', 'mdi-lightning-bolt',
  'mdi-biohazard', 'mdi-eye-off', 'mdi-eye-off-outline', 'mdi-ghost', 'mdi-sleep', 'mdi-brain',
  'mdi-star-circle', 'mdi-star-four-points', 'mdi-heart-pulse', 'mdi-shield', 'mdi-sword', 'mdi-run-fast',
  'mdi-link-variant', 'mdi-account-arrow-down', 'mdi-weather-windy', 'mdi-head-question', 'mdi-emoticon-angry', 'mdi-hand-back-left',
];

const c = props.condition;
const form = ref<ConditionForm>(c
  ? { key: c.key, label: c.label, iconMdi: c.iconMdi, color: c.color, animationType: c.animationType, animationSpeed: c.animationSpeed, showAura: c.showAura, auraSize: c.auraSize }
  : { key: '', label: '', iconMdi: 'mdi-shield', color: '#fdc800', animationType: 'none', animationSpeed: 'normal', showAura: false, auraSize: 'medium' });
// While creating, the key follows the name until it is typed by hand.
const keyTouched = ref(!!c);
const saving = ref(false);
const errorMsg = ref('');

const safeColor = computed(() => (COLOR_RE.test(form.value.color) ? form.value.color : '#9ca3af'));
const iconOk = computed(() => iconExists(form.value.iconMdi));

function onLabelInput(value: string | number | null) {
  if (!keyTouched.value) form.value.key = slugifyKey(String(value ?? ''));
}

function effectsText(f: ConditionForm): string {
  return conditionEffectsText(t, f);
}

async function save() {
  if (!iconOk.value) return;
  errorMsg.value = '';
  saving.value = true;
  try {
    const dto = { ...form.value, label: form.value.label.trim() };
    if (props.condition) await conditionStore.updateDefinition(props.condition.id, dto);
    else await conditionStore.createDefinition(dto);
    onDialogOK();
  } catch (error: unknown) {
    errorMsg.value = apiErrorMessage(error);
  } finally {
    saving.value = false;
  }
}
</script>

<style scoped>
.cond-dialog { width: 600px; }
.field-group { display: flex; flex-direction: column; gap: 12px; }
.field-label { margin: 0; font-family: var(--sd-mono); font-size: 0.75rem; font-weight: 400; letter-spacing: 0.1em; text-transform: uppercase; color: var(--sd-ink-muted); }

/* Preview: the badge as on a token */
.preview {
  display: flex; align-items: center; gap: 16px;
  padding: 12px 16px; border: 1px solid var(--sd-line-soft); border-radius: 4px; background: rgba(4, 8, 15, 0.45);
}
.preview-text { min-width: 0; }
.preview-label { font-family: var(--sd-display); font-size: 1.25rem; color: var(--sd-ink); overflow-wrap: anywhere; }
.preview-effects { margin-top: 2px; font-size: 0.75rem; color: var(--sd-ink-muted); }

/* Icons: a grid of choices, the chosen one gold */
.icon-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(40px, 1fr)); gap: 8px; }
.icon-choice {
  height: 40px; border-radius: 4px; cursor: pointer; display: grid; place-items: center;
  border: 1px solid var(--sd-line-soft); background: rgba(4, 8, 15, 0.6); color: var(--sd-ink-muted);
  transition: border-color 0.15s, color 0.15s;
}
.icon-choice:hover { border-color: rgba(253, 200, 0, 0.45); color: var(--sd-ink); }
.icon-choice:focus-visible { outline: 2px solid var(--sd-gold); outline-offset: 2px; }
.icon-choice--on, .icon-choice--on:hover { border-color: var(--sd-gold); background: rgba(253, 200, 0, 0.12); color: var(--sd-gold); }

.form-row { display: flex; gap: 12px; }
.form-row > * { flex: 1; min-width: 0; }
.form-row--color { align-items: flex-start; }
.form-row--toggle { align-items: center; }
.form-row--toggle > .q-toggle { flex: 0 0 auto; }
.color-picker-native {
  flex: 0 0 44px; width: 44px; height: 40px; padding: 0; cursor: pointer;
  border: 1px solid var(--sd-line-soft); border-radius: 4px; background: none;
}

@media (max-width: 599px) {
  .form-row:not(.form-row--color) { flex-direction: column; align-items: stretch; }
}
</style>
