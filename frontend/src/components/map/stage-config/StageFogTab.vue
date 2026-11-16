<template>
  <div class="panel-content">
    <div class="form-section">
      <div class="toggle-row">
        <div>
          <div class="field-label">{{ $t('map.stageConfig.fogLabel') }}</div>
          <div class="field-hint">{{ $t('map.stageConfig.fogHint') }}</div>
        </div>
        <q-toggle v-model="form.fogEnabled" color="primary" />
      </div>
    </div>

    <div class="form-section">
      <div class="toggle-row">
        <div>
          <div class="field-label">{{ $t('map.stageConfig.explorationLabel') }}</div>
          <div class="field-hint">{{ $t('map.stageConfig.explorationHint') }}</div>
        </div>
        <q-toggle v-model="form.fogExplorationEnabled" color="primary" :disable="!form.fogEnabled" />
      </div>
    </div>

    <div class="form-section">
      <div class="field-label">{{ $t('map.stageConfig.opacitiesLabel') }}</div>
      <div class="field-hint">{{ $t('map.stageConfig.opacitiesHint') }}</div>
      <div class="row q-gutter-sm q-mt-xs">
        <q-input class="col dialog-input" dense type="number" step="0.05" min="0" max="1" :label="$t('map.stageConfig.unexplored')" outlined dark color="primary" v-model.number="form.fogUnexploredOpacity" :disable="!form.fogEnabled" />
        <q-input class="col dialog-input" dense type="number" step="0.05" min="0" max="1" :label="$t('map.stageConfig.exploredHidden')" outlined dark color="primary" v-model.number="form.fogExploredOpacity" :disable="!form.fogEnabled" />
      </div>
    </div>

    <StageColorField
      v-model="form.fogColorHex"
      :label="$t('map.stageConfig.fogColorLabel')"
      :hint="$t('map.stageConfig.fogColorHint')"
      :disable="!form.fogEnabled"
    />

    <div class="form-section">
      <div class="field-label">{{ $t('map.stageConfig.resolutionLabel') }}</div>
      <div class="field-hint">{{ $t('map.stageConfig.resolutionHint') }}</div>
      <q-input v-model.number="form.fogResolution" type="number" outlined dense dark color="primary" class="dialog-input q-mt-xs" :disable="!form.fogEnabled">
        <template #prepend><q-icon name="mdi-grid" color="primary" size="18px" /></template>
      </q-input>
    </div>

    <div class="danger-zone">
      <div class="danger-title">{{ $t('map.stageConfig.dangerTitle') }}</div>
      <div class="field-hint">{{ $t('map.stageConfig.dangerHint') }}</div>
      <q-btn no-caps dense icon="mdi-restart" :label="$t('map.stageConfig.resetBtn')" class="btn-danger q-mt-xs" :disable="!form.fogEnabled || !form.id" @click="onResetFog" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { MapStore } from 'src/stores/map';
import dialog from 'src/plugin/dialog';
import type { StageConfigForm } from './stageConfigForm';
import StageColorField from './StageColorField.vue';

const form = defineModel<StageConfigForm>('form', { required: true });
const { t } = useI18n();
const $t = t;
const mapStore = MapStore();

function onResetFog() {
  dialog.showDialog(
    t('map.stageConfig.resetTitle'),
    t('map.stageConfig.resetMsg', { name: form.value.name }),
    t('map.stageConfig.resetConfirm'),
    async () => {
      await mapStore.resetExploration(form.value.id);
    },
    t('map.stageConfig.resetHeader'),
  );
}
</script>

<style scoped lang="scss">
@use './stage-form';

/* Danger zone */
.danger-zone {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 14px;
  background: rgba(239, 68, 68, 0.06);
  border: 1px solid rgba(239, 68, 68, 0.18);
  border-radius: 10px;
}
.danger-title {
  font-size: 13px;
  font-weight: 500;
  color: #F87171;
  font-family: 'Inter', sans-serif;
}
.btn-danger {
  background: rgba(239, 68, 68, 0.12) !important;
  border: 1px solid rgba(239, 68, 68, 0.30) !important;
  color: #F87171 !important;
  border-radius: 8px !important;
  &:hover:not([disabled]) { background: rgba(239, 68, 68, 0.22) !important; border-color: rgba(239, 68, 68, 0.50) !important; }
}
</style>
