<template>
  <div>
    <div class="field-group">
      <div class="field-label">{{ t('character.configDialog.light.enabledLabel') }}</div>
      <div class="field-desc">{{ t('character.configDialog.light.enabledDesc') }}</div>
      <q-toggle v-model="form.lightEnabled" :aria-label="t('character.configDialog.light.enabledLabel')" dark color="primary" class="q-mt-sm" />
    </div>

    <div class="field-group">
      <div class="field-label">{{ t('character.configDialog.light.rangeLabel') }}</div>
      <div class="field-desc">{{ t('character.configDialog.light.rangeDesc') }}</div>
      <q-input
        v-model.number="form.lightRangeMeters" :aria-label="t('character.configDialog.light.rangeLabel')"
        type="number" outlined dense dark color="primary"
        class="dialog-input q-mt-sm"
        :rules="[(v) => v >= 0 || '≥ 0']"
      />
    </div>

    <div class="field-group">
      <div class="field-label">{{ t('character.configDialog.light.attenuationLabel') }}</div>
      <div class="field-desc">{{ t('character.configDialog.light.attenuationDesc') }}</div>
      <q-input
        v-model.number="form.lightAttenuationMeters" :aria-label="t('character.configDialog.light.attenuationLabel')"
        type="number" outlined dense dark color="primary"
        class="dialog-input q-mt-sm"
        :rules="[(v) => v >= 0 || '≥ 0']"
      />
    </div>

    <div class="field-group">
      <div class="field-label">{{ t('character.configDialog.light.angleLabel') }}</div>
      <div class="field-desc">{{ t('character.configDialog.light.angleDesc') }}</div>
      <q-input
        v-model.number="form.lightAngleDeg" :aria-label="t('character.configDialog.light.angleLabel')"
        type="number" outlined dense dark color="primary"
        class="dialog-input q-mt-sm"
        :rules="[(v) => (v >= 0 && v <= 360) || '0–360']"
      />
    </div>

    <div class="field-group">
      <div class="field-label">{{ t('character.configDialog.light.colorLabel') }}</div>
      <div class="field-desc">{{ t('character.configDialog.light.colorDesc') }}</div>
      <q-input
        filled readonly
        v-model="form.lightColorHex"
        dark color="primary"
        :label="t('character.configDialog.light.colorInput')"
        class="dialog-input q-mt-sm"
      >
        <template #prepend>
          <div class="color-swatch" :style="{ backgroundColor: form.lightColorHex }" />
        </template>
        <template #append>
          <q-icon name="mdi-eyedropper" class="cursor-pointer" color="primary">
            <q-popup-proxy cover transition-show="scale" transition-hide="scale">
              <q-color v-model="form.lightColorHex" format-model="hex" no-header />
            </q-popup-proxy>
          </q-icon>
        </template>
      </q-input>
    </div>

    <div class="field-group">
      <div class="field-label">{{ t('character.configDialog.light.intensityLabel') }}</div>
      <div class="field-desc">{{ t('character.configDialog.light.intensityDesc') }}</div>
      <q-slider v-model.number="form.lightIntensity" :aria-label="t('character.configDialog.light.intensityLabel')" :min="0" :max="1" :step="0.05" color="primary" dark class="q-mt-sm" />
    </div>

    <div class="field-group">
      <div class="field-label">{{ t('character.configDialog.light.animationLabel') }}</div>
      <div class="field-desc">{{ t('character.configDialog.light.animationDesc') }}</div>
      <q-select
        v-model="form.lightAnimation" :aria-label="t('character.configDialog.light.animationLabel')"
        :options="animationOptions"
        emit-value map-options
        outlined dense dark color="primary"
        class="dialog-input q-mt-sm"
      />
    </div>

    <div class="field-group">
      <div class="field-label">{{ t('character.configDialog.light.visibilityLabel') }}</div>
      <div class="field-desc">{{ t('character.configDialog.light.visibilityDesc') }}</div>
      <q-input
        v-model.number="form.lightVisibilityRange" :aria-label="t('character.configDialog.light.visibilityLabel')"
        type="number" outlined dense dark color="primary"
        class="dialog-input q-mt-sm"
        :min="0" :step="1"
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

const animationOptions = computed(() =>
  (['none', 'torch', 'fire', 'flicker', 'pulse', 'breathe', 'magic', 'strobe', 'emergency'] as const).map((value) => ({
    value,
    label: t(`character.configDialog.light.anim${value.charAt(0).toUpperCase()}${value.slice(1)}`),
  })),
);
</script>

<style scoped lang="scss">
@use './char-form';
</style>
