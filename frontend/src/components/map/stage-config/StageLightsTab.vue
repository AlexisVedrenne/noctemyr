<template>
  <div class="panel-content">
    <div class="form-section">
      <div class="toggle-row">
        <div>
          <div class="field-label">{{ $t('map.stageConfig.dirLightLabel') }}</div>
          <div class="field-hint">{{ $t('map.stageConfig.dirLightHint') }}</div>
        </div>
        <q-toggle v-model="form.globalLightEnabled" color="primary" />
      </div>
    </div>

    <div class="form-section">
      <div class="field-label">{{ $t('map.stageConfig.intensityLabel') }}</div>
      <div class="field-hint">{{ $t('map.stageConfig.lightIntensityHint') }}</div>
      <div class="slider-row q-mt-xs">
        <q-slider v-model.number="form.globalLightIntensity" :min="0" :max="1" :step="0.05" color="primary" class="slider-track" />
        <q-input v-model.number="form.globalLightIntensity" type="number" outlined dense dark color="primary" class="dialog-input slider-input" />
      </div>
    </div>

    <StageColorField
      v-model="form.globalLightColor"
      :label="$t('map.stageConfig.lightColorLabel')"
      :hint="$t('map.stageConfig.lightColorHint')"
    />

    <div class="form-section">
      <div class="field-label">{{ $t('map.stageConfig.lightAngleLabel') }}</div>
      <div class="field-hint">{{ $t('map.stageConfig.lightAngleHint') }}</div>
      <q-input v-model.number="form.globalLightAngle" type="number" outlined dense dark color="primary" class="dialog-input q-mt-xs">
        <template #prepend><q-icon name="mdi-angle-right" color="primary" size="18px" /></template>
      </q-input>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import type { StageConfigForm } from './stageConfigForm';
import StageColorField from './StageColorField.vue';

const form = defineModel<StageConfigForm>('form', { required: true });
const { t: $t } = useI18n();
</script>

<style scoped lang="scss">
@use './stage-form';
</style>
