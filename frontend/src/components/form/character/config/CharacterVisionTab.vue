<template>
  <div class="cc-tab">
    <section class="cc-section" aria-labelledby="cc-vision">
      <div class="cc-switch">
        <div class="cc-switch-text">
          <h3 id="cc-vision" class="cc-section-title"><q-icon name="mdi-eye-outline" size="18px" />{{ t('character.configDialog.vision.enabledLabel') }}</h3>
          <span class="cc-hint">{{ t('character.configDialog.vision.enabledDesc') }}</span>
        </div>
        <q-toggle v-model="form.visionEnabled" :aria-label="t('character.configDialog.vision.enabledLabel')" dark color="primary" />
      </div>
    </section>

    <!-- Kept visible when vision is off (greyed), so the values are not lost from sight -->
    <section class="cc-section" :class="{ 'cc-off': !form.visionEnabled }">
      <div class="cc-row">
        <div class="cc-fields">
          <q-input v-model.number="form.visionRangeMeters" :label="t('character.configDialog.vision.rangeLabel')" :disable="!form.visionEnabled" type="number" :min="0" outlined dense dark color="primary" />
          <p class="cc-hint">{{ t('character.configDialog.vision.rangeDesc') }}</p>
        </div>
        <div class="cc-fields">
          <q-input v-model.number="form.visionAngleDeg" :label="t('character.configDialog.vision.angleLabel')" :disable="!form.visionEnabled" type="number" :min="0" :max="360" outlined dense dark color="primary" />
          <p class="cc-hint">{{ t('character.configDialog.vision.angleDesc') }}</p>
        </div>
      </div>
      <div class="cc-fields">
        <q-select
          v-model="form.visionMode"
          :label="t('character.configDialog.vision.modeLabel')"
          :disable="!form.visionEnabled"
          :options="modeOptions"
          emit-value map-options
          outlined dense dark color="primary"
          options-dark popup-content-class="sg-pop"
        />
        <p class="cc-hint">{{ t('character.configDialog.vision.modeDesc') }}</p>
      </div>
    </section>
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
