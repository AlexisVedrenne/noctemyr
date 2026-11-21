<template>
  <q-dialog ref="dialogRef" no-backdrop-dismiss @hide="onDialogHide">
    <div class="cond-dialog">
      <q-form class="dialog-form" @submit="save">
        <div class="header-bar" />
        <div class="dialog-header">
          <div class="header-icon" aria-hidden="true"><q-icon name="mdi-shield-star-outline" size="16px" /></div>
          <h2 class="header-title">{{ props.condition ? t('admin.conditions.dialog.editTitle') : t('admin.conditions.dialog.createTitle') }}</h2>
          <q-btn flat round dense icon="mdi-close" size="sm" color="grey-4" :aria-label="t('common.close')" @click="onDialogCancel" />
        </div>

        <div class="dialog-body">
          <!-- Live preview: what the token badge will look like -->
          <div class="preview" aria-hidden="true">
            <div class="preview-token">
              <div
                v-if="form.showAura"
                class="preview-aura"
                :class="`preview-aura--${form.auraSize}`"
                :style="{ background: `radial-gradient(circle, ${safeColor}66 0%, ${safeColor}00 70%)` }"
              />
              <div
                class="preview-badge"
                :class="[`anim-${form.animationType}`, `speed-${form.animationSpeed}`]"
                :style="{ borderColor: safeColor, color: safeColor, '--cond-color': safeColor }"
              >
                <q-icon :name="iconOk ? form.iconMdi : 'mdi-help'" size="26px" />
              </div>
            </div>
            <div class="preview-text">
              <div class="preview-label">{{ form.label || t('admin.conditions.dialog.previewEmpty') }}</div>
              <div class="preview-effects">{{ effectsText(form) }}</div>
            </div>
          </div>

          <div class="form-row">
            <q-input
              v-model="form.label"
              :label="t('admin.conditions.dialog.label')"
              outlined dense dark color="primary"
              class="dialog-input"
              maxlength="50"
              :rules="[(v: string) => !!v?.trim() || t('common.required')]"
              hide-bottom-space
              autofocus
              @update:model-value="onLabelInput"
            />
            <q-input
              v-model="form.key"
              :label="t('admin.conditions.dialog.key')"
              outlined dense dark color="primary"
              class="dialog-input dialog-input--mono"
              maxlength="50"
              :readonly="!!props.condition"
              :hint="props.condition ? t('admin.conditions.dialog.keyLocked') : t('admin.conditions.dialog.keyHint')"
              :rules="[(v: string) => KEY_RE.test(v) || t('admin.conditions.dialog.keyInvalid')]"
              @update:model-value="keyTouched = true"
            />
          </div>

          <!-- Icon: common ones in a grid, any Material Design name typed below -->
          <div>
            <div id="cond-icon-label" class="field-label">{{ t('admin.conditions.dialog.icon') }}</div>
            <div class="icon-grid" role="radiogroup" aria-labelledby="cond-icon-label">
              <button
                v-for="icon in ICONS"
                :key="icon"
                type="button"
                role="radio"
                class="icon-choice"
                :class="{ active: form.iconMdi === icon }"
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
              outlined dense dark color="primary"
              class="dialog-input dialog-input--mono q-mt-sm"
              :error="!iconOk"
              :error-message="t('admin.conditions.dialog.iconUnknown')"
              :hint="t('admin.conditions.dialog.iconHint')"
            />
          </div>

          <div class="form-row form-row--color">
            <q-input
              v-model="form.color"
              :label="t('admin.conditions.dialog.color')"
              outlined dense dark color="primary"
              class="dialog-input dialog-input--mono"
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
              outlined dense dark color="primary"
              class="dialog-input"
            />
            <q-select
              v-model="form.animationSpeed"
              :options="SPEEDS.map((v) => ({ value: v, label: t(`admin.conditions.speed.${v}`) }))"
              emit-value map-options
              :label="t('admin.conditions.dialog.speed')"
              :disable="form.animationType === 'none'"
              outlined dense dark color="primary"
              class="dialog-input"
            />
          </div>

          <div class="form-row form-row--toggle">
            <q-toggle v-model="form.showAura" :label="t('admin.conditions.dialog.aura')" color="primary" dark />
            <q-select
              v-if="form.showAura"
              v-model="form.auraSize"
              :options="AURAS.map((v) => ({ value: v, label: t(`admin.conditions.aura.${v}`) }))"
              emit-value map-options
              :label="t('admin.conditions.dialog.auraSize')"
              outlined dense dark color="primary"
              class="dialog-input"
            />
          </div>
        </div>

        <!-- Outside the scrolling body: always visible next to the buttons -->
        <div v-if="errorMsg" class="dialog-error" role="alert">
          <q-icon name="mdi-alert-circle-outline" size="18px" />
          <span>{{ errorMsg }}</span>
        </div>

        <div class="dialog-footer">
          <button type="button" class="btn-cancel" @click="onDialogCancel">{{ t('common.cancel') }}</button>
          <q-btn type="submit" unelevated no-caps :label="t('common.save')" class="btn-submit" :loading="saving" />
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
import type { ConditionDefinitionDto } from 'src/interfaces/api/map/conditionDefinitionDto';

const props = withDefaults(defineProps<{ condition?: ConditionDefinitionDto | undefined }>(), { condition: undefined });
defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();
const { t } = useI18n();
const conditionStore = ConditionStore();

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
  : { key: '', label: '', iconMdi: 'mdi-shield', color: '#6366f1', animationType: 'none', animationSpeed: 'normal', showAura: false, auraSize: 'medium' });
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

<style scoped lang="scss">
.cond-dialog {
  width: 540px; max-width: 96vw; max-height: 92vh;
  display: flex; flex-direction: column;
  background: rgba(20, 17, 56, 0.94);
  backdrop-filter: blur(24px) saturate(1.5);
  -webkit-backdrop-filter: blur(24px) saturate(1.5);
  border: 1px solid rgba(167, 139, 250, 0.18);
  border-radius: 20px;
  box-shadow: 0 24px 60px rgba(0,0,0,0.42), 0 0 0 1px rgba(255,255,255,0.06), inset 0 1px 0 rgba(255,255,255,0.08);
  overflow: hidden; color: #EEF2FF;
}
.dialog-form { display: contents; }
.header-bar { height: 3px; background: linear-gradient(90deg, #6366F1 0%, #A78BFA 55%, #F59E0B 100%); flex-shrink: 0; }
.dialog-header {
  display: flex; align-items: center; gap: 10px; padding: 16px 20px;
  background: rgba(99,102,241,0.08); border-bottom: 1px solid rgba(167,139,250,0.12); flex-shrink: 0;
}
.header-icon {
  width: 30px; height: 30px; border-radius: 8px;
  background: rgba(99,102,241,0.15); border: 1px solid rgba(167,139,250,0.20);
  display: flex; align-items: center; justify-content: center; color: #A78BFA;
}
.header-title { flex: 1; margin: 0; font-family: 'Gloock', serif; font-size: 1rem; font-weight: 400; color: #EEF2FF; }
.dialog-body { flex: 1; overflow-y: auto; padding: 20px; display: flex; flex-direction: column; gap: 16px; }

.field-label {
  font-family: 'Inter', sans-serif; font-size: 11px; font-weight: 600;
  text-transform: uppercase; letter-spacing: 0.09em; color: #A5B4FC; margin-bottom: 8px;
}

/* Preview */
.preview {
  display: flex; align-items: center; gap: 18px;
  padding: 14px 16px; border-radius: 12px;
  background: rgba(99, 102, 241, 0.06); border: 1px solid rgba(167, 139, 250, 0.12);
}
.preview-token { position: relative; width: 64px; height: 64px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; }
.preview-aura { position: absolute; border-radius: 50%; }
.preview-aura--small { inset: -6px; }
.preview-aura--medium { inset: -14px; }
.preview-aura--large { inset: -22px; }
.preview-badge {
  position: relative; width: 48px; height: 48px; border-radius: 50%;
  border: 2px solid; background: rgba(15, 12, 40, 0.85);
  display: flex; align-items: center; justify-content: center;
}
.preview-label { font-family: 'Gloock', serif; font-size: 16px; color: #EEF2FF; }
.preview-effects { font-family: 'Inter', sans-serif; font-size: 12px; color: #A5B4FC; margin-top: 2px; }

.speed-slow { --cond-speed: 2.4s; }
.speed-normal { --cond-speed: 1.4s; }
.speed-fast { --cond-speed: 0.7s; }
.anim-pulse { animation: cond-pulse var(--cond-speed) ease-in-out infinite; }
.anim-glow { animation: cond-glow var(--cond-speed) ease-in-out infinite; }
.anim-shake { animation: cond-shake var(--cond-speed) ease-in-out infinite; }
.anim-flash { animation: cond-flash var(--cond-speed) steps(2, jump-none) infinite; }
.anim-rotate :deep(.q-icon) { animation: cond-rotate var(--cond-speed) linear infinite; }
@keyframes cond-pulse { 50% { transform: scale(1.12); } }
@keyframes cond-glow { 50% { box-shadow: 0 0 14px 4px var(--cond-color); } }
@keyframes cond-shake { 25% { transform: translateX(-3px); } 75% { transform: translateX(3px); } }
@keyframes cond-flash { 50% { opacity: 0.25; } }
@keyframes cond-rotate { to { transform: rotate(360deg); } }

/* Icons */
.icon-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(40px, 1fr)); gap: 6px; }
.icon-choice {
  height: 40px; border-radius: 8px; cursor: pointer;
  display: flex; align-items: center; justify-content: center;
  border: 1px solid rgba(167, 139, 250, 0.18); background: rgba(255, 255, 255, 0.03); color: #C7D2FE;
  transition: all 150ms ease;
  &:hover { border-color: rgba(167, 139, 250, 0.45); background: rgba(99, 102, 241, 0.10); }
  &:focus-visible { outline: 2px solid #A78BFA; outline-offset: 2px; }
  &.active { background: rgba(99, 102, 241, 0.25); border-color: rgba(129, 140, 248, 0.85); color: #fff; }
}

.form-row { display: flex; gap: 12px; }
.form-row--color { align-items: flex-start; }
.form-row--toggle { align-items: center; }
.color-picker-native {
  width: 44px; height: 40px; border: none; background: none;
  cursor: pointer; border-radius: 8px; padding: 0; flex-shrink: 0;
}

.dialog-input { flex: 1; min-width: 0; }
.dialog-input :deep(.q-field__control) { background: rgba(255,255,255,0.05); border-radius: 8px; }
.dialog-input :deep(.q-field--outlined .q-field__control:before) { border-color: rgba(167,139,250,0.20); border-radius: 8px; }
.dialog-input :deep(.q-field__label) { color: #A5B4FC; font-family: 'Inter', sans-serif; }
.dialog-input :deep(.q-field__native), .dialog-input :deep(.q-field__input) { color: #EEF2FF; font-family: 'Inter', sans-serif; font-size: 14px; }
.dialog-input--mono :deep(.q-field__native) { font-family: 'JetBrains Mono', monospace; font-size: 13px; }
.dialog-input :deep(.q-field__messages) { color: #A5B4FC; }
.dialog-input :deep(.q-field--error .q-field__bottom) { color: #F87171; }

.dialog-error {
  margin: 0 16px 4px; flex-shrink: 0;
  display: flex; align-items: flex-start; gap: 8px; padding: 10px 12px; border-radius: 10px;
  background: rgba(239, 68, 68, 0.12); border: 1px solid rgba(248, 113, 113, 0.35); color: #FECACA;
  font-family: 'Inter', sans-serif; font-size: 13px;
}

.dialog-footer {
  display: flex; align-items: center; justify-content: flex-end; gap: 10px;
  padding: 14px 20px; border-top: 1px solid rgba(167,139,250,0.10); flex-shrink: 0;
}
.btn-cancel {
  background: none; border: none; cursor: pointer;
  font-family: 'Inter', sans-serif; font-size: 13px; color: #A5B4FC;
  padding: 8px 12px; border-radius: 6px; transition: color 150ms, background 150ms;
}
.btn-cancel:hover { color: #E0E7FF; background: rgba(255,255,255,0.05); }
.btn-submit {
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%) !important;
  color: #fff !important; font-size: 13px !important; font-weight: 600 !important;
  padding: 6px 20px !important; border-radius: 8px !important;
  box-shadow: 0 4px 14px rgba(99,102,241,0.40) !important;
}

@media (max-width: 599px) {
  .form-row:not(.form-row--color) { flex-direction: column; align-items: stretch; }
}
</style>
