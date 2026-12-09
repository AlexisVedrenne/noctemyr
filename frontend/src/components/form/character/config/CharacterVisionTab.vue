<template>
  <div>
    <div class="field-group">
      <div class="field-label">{{ t('character.configDialog.vision.enabledLabel') }}</div>
      <div class="field-desc">{{ t('character.configDialog.vision.enabledDesc') }}</div>
      <q-toggle v-model="form.visionEnabled" :aria-label="t('character.configDialog.vision.enabledLabel')" dark color="primary" class="q-mt-sm" />
    </div>

    <div class="field-group">
      <div class="field-label">{{ t('character.configDialog.vision.rangeLabel') }}</div>
      <div class="field-desc">{{ t('character.configDialog.vision.rangeDesc') }}</div>
      <q-input v-model.number="form.visionRangeMeters" :aria-label="t('character.configDialog.vision.rangeLabel')" type="number" outlined dense dark color="primary" class="dialog-input q-mt-sm" />
    </div>

    <div class="field-group">
      <div class="field-label">{{ t('character.configDialog.vision.angleLabel') }}</div>
      <div class="field-desc">{{ t('character.configDialog.vision.angleDesc') }}</div>
      <q-input v-model.number="form.visionAngleDeg" :aria-label="t('character.configDialog.vision.angleLabel')" type="number" outlined dense dark color="primary" class="dialog-input q-mt-sm" />
    </div>

    <div class="field-group">
      <div class="field-label">{{ t('character.configDialog.vision.modeLabel') }}</div>
      <div class="field-desc">{{ t('character.configDialog.vision.modeDesc') }}</div>
      <q-select
        v-model="form.visionMode" :aria-label="t('character.configDialog.vision.modeLabel')"
        :options="modeOptions"
        emit-value map-options
        outlined dense dark color="primary"
        class="dialog-input q-mt-sm"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { CharacterConfigForm } from './characterConfigForm';

const form = defineModel<CharacterConfigForm>('form', { required: true });
const { t } = useI18n();

const modeOptions = computed(() => [
  { label: t('character.configDialog.vision.modeBasic'), value: 'basic' },
  { label: t('character.configDialog.vision.modeDarkvision'), value: 'darkvision' },
  { label: t('character.configDialog.vision.modeBlindsight'), value: 'blindsight' },
  { label: t('character.configDialog.vision.modeTruesight'), value: 'truesight' },
]);
</script>

<style scoped lang="scss">
@use './char-form';
</style>
