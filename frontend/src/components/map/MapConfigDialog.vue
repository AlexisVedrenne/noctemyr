<template>
  <q-dialog ref="dialogRef" persistent @hide="onDialogHide">
    <div class="map-config-dialog">
      <div class="header-bar" />

      <div class="dialog-header">
        <div class="header-icon">
          <q-icon name="mdi-map-outline" size="16px" />
        </div>
        <div class="header-info">
          <div class="header-title">{{ $t('map.config.title') }}</div>
          <div class="header-subtitle">{{ map?.name }}</div>
        </div>
        <q-btn
          flat round dense icon="mdi-close" color="purple-3" size="sm"
          :aria-label="$t('common.close')"
          :disable="loading"
          @click="onDialogCancel"
        />
      </div>

      <q-form class="dialog-form" @submit="submit">
        <div class="panels-wrapper">
          <div class="panel-content">
            <div class="form-section">
              <div class="field-label">{{ $t('map.config.nameLabel') }}</div>
              <div class="field-hint">{{ $t('map.config.nameHint') }}</div>
              <q-input
                v-model="form.name"
                outlined dense dark color="primary"
                class="dialog-input q-mt-xs"
                maxlength="100"
                :aria-label="$t('map.config.nameLabel')"
                :rules="[(val) => !!val?.trim() || $t('map.form.nameRequired')]"
              >
                <template #prepend>
                  <q-icon name="mdi-map-outline" color="primary" size="18px" />
                </template>
              </q-input>
            </div>

            <div class="form-section">
              <div class="field-label">{{ $t('map.form.descriptionInput') }}</div>
              <div class="field-hint">{{ $t('map.config.descriptionHint') }}</div>
              <q-input
                v-model="form.description"
                type="textarea"
                outlined dark color="primary"
                autogrow
                class="dialog-input q-mt-xs"
                :aria-label="$t('map.form.descriptionInput')"
              >
                <template #prepend>
                  <q-icon name="mdi-text-box-outline" color="primary" size="18px" />
                </template>
              </q-input>
            </div>

            <div class="form-section">
              <div class="field-label">{{ $t('map.config.gridSizeLabel') }}</div>
              <div class="field-hint">{{ $t('map.config.gridSizeHint') }}</div>
              <q-input
                v-model.number="form.gridSize"
                type="number"
                outlined dense dark color="primary"
                class="dialog-input q-mt-xs"
                :aria-label="$t('map.config.gridSizeLabel')"
                :rules="[gridRule]"
              >
                <template #prepend>
                  <q-icon name="mdi-grid" color="primary" size="18px" />
                </template>
              </q-input>
            </div>

            <div class="form-section">
              <div class="field-label">{{ $t('map.config.showGridLabel') }}</div>
              <div class="field-hint">{{ $t('map.config.showGridHint') }}</div>
              <q-toggle
                v-model="form.showGrid"
                :label="$t('map.config.showGridToggle')"
                color="primary"
                class="q-mt-xs"
              />
            </div>

            <div class="form-section">
              <div class="field-label">{{ $t('map.config.syncLabel') }}</div>
              <div class="field-hint">{{ $t('map.config.syncHint') }}</div>
              <q-toggle
                v-model="form.syncWeather"
                :label="$t('map.config.syncWeatherToggle')"
                color="primary"
                class="q-mt-xs"
              />
              <q-toggle
                v-model="form.syncDayNight"
                :label="$t('map.config.syncDayNightToggle')"
                color="primary"
              />
            </div>
          </div>
        </div>

        <div v-if="error" class="dialog-error" role="alert">
          <q-icon name="mdi-alert-circle-outline" size="16px" />
          <span>{{ error }}</span>
        </div>

        <div class="dialog-footer">
          <button type="button" class="btn-cancel" :disabled="loading" @click="onDialogCancel">{{ $t('common.cancel') }}</button>
          <q-btn
            type="submit"
            :label="$t('map.config.save')"
            icon="mdi-content-save-outline"
            no-caps
            class="btn-submit"
            :loading="loading"
          />
        </div>
      </q-form>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
// Map settings (name, description, grid). Its levels are managed in the Maps panel and in
// each level's own configuration.
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDialogPluginComponent } from 'quasar';
import type { MapDto } from 'src/interfaces/api/map/mapDto';
import { MapStore } from 'src/stores/map';
import { CampaignStore } from 'src/stores/campaign';
import { apiErrorMessage } from 'src/plugin/apiError';
import { useEscapeToCancel } from 'src/composables/useEscapeToCancel';
import { gridSizeRule } from './mapRules';

const props = defineProps<{ map: MapDto }>();
defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();
const { t } = useI18n();
const mapStore = MapStore();
const campaignStore = CampaignStore();

const loading = ref(false);
const error = ref('');
const form = ref({
  name: props.map.name ?? '',
  description: props.map.description ?? '',
  gridSize: props.map.gridSize ?? 70,
  showGrid: (props.map as unknown as { showGrid?: boolean }).showGrid ?? true,
  syncWeather: props.map.syncWeather ?? false,
  syncDayNight: props.map.syncDayNight ?? false,
});
const gridRule = (val: unknown) => gridSizeRule(val, t);

useEscapeToCancel(() => { if (!loading.value) onDialogCancel(); });

async function submit() {
  const campaignId = campaignStore.currentCampaignId;
  if (!campaignId) return;
  loading.value = true;
  error.value = '';
  try {
    // Levels are not sent: the server only changes the map's own settings.
    await mapStore.saveConfig({
      id: props.map.id,
      name: form.value.name.trim(),
      description: form.value.description,
      gridSize: Number(form.value.gridSize),
      showGrid: form.value.showGrid,
      syncWeather: form.value.syncWeather,
      syncDayNight: form.value.syncDayNight,
      // A sync turned on: the other levels take the settings of the level shown, if it is on this map.
      syncFromStageId: props.map.stages?.some((s) => s.id === mapStore.currentStage?.id) ? mapStore.currentStage?.id : null,
      campaign: { id: campaignId },
    } as unknown as MapDto, campaignId);
    onDialogOK();
  } catch (e) {
    error.value = apiErrorMessage(e);
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped lang="scss">
.map-config-dialog {
  width: 640px;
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

.dialog-form {
  display: contents;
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
  flex-shrink: 0;
}

.header-info {
  flex: 1;
}

.header-title {
  font-family: 'Gloock', serif;
  font-size: 1rem;
  color: #EEF2FF;
  line-height: 1.2;
}

.header-subtitle {
  font-size: 12px;
  color: #C7D2FE;
  font-family: 'Inter', sans-serif;
  margin-top: 2px;
}

.panels-wrapper {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}

.panel-content {
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.form-section {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.field-label {
  font-size: 13px;
  font-weight: 500;
  color: #EEF2FF;
  font-family: 'Inter', sans-serif;
}

.field-hint {
  font-size: 12px;
  color: #A5B4FC;
  font-family: 'Inter', sans-serif;
  line-height: 1.4;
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
  :deep(.q-field--error .q-field__bottom) { color: #F87171; font-family: 'Inter', sans-serif; font-size: 11px; }
}

.dialog-error {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 20px 4px;
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px solid rgba(248, 113, 113, 0.45);
  background: rgba(127, 29, 29, 0.35);
  color: #FECACA;
  font-size: 13px;
  flex-shrink: 0;
}

.dialog-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: 14px 20px;
  border-top: 1px solid rgba(167, 139, 250, 0.10);
  flex-shrink: 0;
}

.btn-cancel {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 13px;
  color: #C7D2FE;
  padding: 8px 12px;
  border-radius: 6px;
  transition: color 150ms, background 150ms;
  font-family: 'Inter', sans-serif;

  &:hover { color: #EEF2FF; background: rgba(255, 255, 255, 0.05); }
  &:disabled { opacity: 0.4; cursor: not-allowed; }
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
</style>
