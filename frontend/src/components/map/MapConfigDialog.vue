<template>
  <q-dialog ref="dialogRef" persistent @hide="onDialogHide">
    <div class="seuil-dialog map-config" role="dialog" :aria-labelledby="titleId">
      <SeuilDialogHead
        :title="t('map.config.title')"
        :subtitle="map?.name"
        icon="mdi-map-outline"
        :title-id="titleId"
        @close="() => { if (!loading) onDialogCancel(); }"
      />

      <q-form class="seuil-dialog-form" @submit="submit">
        <div class="seuil-dialog-body">
          <section class="seuil-dialog-section mc-section">
            <h3 class="seuil-dialog-section-title">{{ t('map.config.identityTitle') }}</h3>
            <q-input
              v-model="form.name"
              :label="t('map.config.nameLabel')"
              outlined dense
              maxlength="100"
              :rules="[(val) => !!val?.trim() || t('map.form.nameRequired')]"
            >
              <template #prepend><q-icon name="mdi-map-outline" size="18px" /></template>
            </q-input>
            <p class="seuil-dialog-hint mc-hint">{{ t('map.config.nameHint') }}</p>
            <q-input
              v-model="form.description"
              :label="t('map.form.descriptionInput')"
              type="textarea"
              outlined
              autogrow
            >
              <template #prepend><q-icon name="mdi-text-box-outline" size="18px" /></template>
            </q-input>
            <p class="seuil-dialog-hint">{{ t('map.config.descriptionHint') }}</p>
          </section>

          <section class="seuil-dialog-section mc-section">
            <h3 class="seuil-dialog-section-title">{{ t('map.config.gridTitle') }}</h3>
            <q-input
              v-model.number="form.gridSize"
              type="number"
              :label="t('map.config.gridSizeLabel')"
              outlined dense
              :rules="[gridRule]"
            >
              <template #prepend><q-icon name="mdi-grid" size="18px" /></template>
            </q-input>
            <p class="seuil-dialog-hint mc-hint">{{ t('map.config.gridSizeHint') }}</p>
            <div class="mc-toggle">
              <div>
                <div class="mc-toggle-label">{{ t('map.config.showGridToggle') }}</div>
                <p class="seuil-dialog-hint">{{ t('map.config.showGridHint') }}</p>
              </div>
              <q-toggle v-model="form.showGrid" :aria-label="t('map.config.showGridToggle')" />
            </div>
          </section>

          <section class="seuil-dialog-section mc-section">
            <h3 class="seuil-dialog-section-title">{{ t('map.config.syncLabel') }}</h3>
            <p class="seuil-dialog-hint">{{ t('map.config.syncHint') }}</p>
            <div class="mc-toggle">
              <div class="mc-toggle-label"><q-icon name="mdi-weather-partly-rainy" size="18px" />{{ t('map.config.syncWeatherToggle') }}</div>
              <q-toggle v-model="form.syncWeather" :aria-label="t('map.config.syncWeatherToggle')" />
            </div>
            <div class="mc-toggle">
              <div class="mc-toggle-label"><q-icon name="mdi-weather-sunset" size="18px" />{{ t('map.config.syncDayNightToggle') }}</div>
              <q-toggle v-model="form.syncDayNight" :aria-label="t('map.config.syncDayNightToggle')" />
            </div>
          </section>

          <div v-if="error" class="dialog-error" role="alert">
            <q-icon name="mdi-alert-circle-outline" size="16px" />
            <span>{{ error }}</span>
          </div>
        </div>

        <div class="seuil-dialog-foot">
          <q-btn flat no-caps class="seuil-dialog-cancel" :label="t('common.cancel')" :disable="loading" @click="onDialogCancel" />
          <q-btn type="submit" unelevated no-caps class="seuil-dialog-ok" icon="mdi-content-save-outline" :label="t('map.config.save')" :loading="loading" />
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
import { useEscapeToCancel } from 'src/composables/ui/useEscapeToCancel';
import { gridSizeRule } from './mapRules';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';

const props = defineProps<{ map: MapDto }>();
defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();
const { t } = useI18n();
const mapStore = MapStore();
const campaignStore = CampaignStore();

const titleId = `map-config-${Math.random().toString(36).slice(2, 8)}`;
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

<style scoped>
.map-config { width: 520px; }
.mc-section { display: flex; flex-direction: column; gap: 10px; }
/* Under a field with rules: its error line already leaves room */
.mc-hint { margin-top: -12px; }
.mc-toggle { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.mc-toggle-label { display: flex; align-items: center; gap: 8px; color: var(--sd-ink); font-size: 0.875rem; }
.mc-toggle-label .q-icon { color: var(--sd-ink-muted); }
</style>
