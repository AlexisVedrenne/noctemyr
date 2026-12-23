<template>
  <div class="cc-tab">
    <section class="cc-section" aria-labelledby="cc-light">
      <div class="cc-switch">
        <div class="cc-switch-text">
          <h3 id="cc-light" class="cc-section-title"><q-icon name="mdi-lightbulb-outline" size="18px" />{{ t('character.configDialog.light.enabledLabel') }}</h3>
          <span class="cc-hint">{{ t('character.configDialog.light.enabledDesc') }}</span>
        </div>
        <q-toggle v-model="form.lightEnabled" :aria-label="t('character.configDialog.light.enabledLabel')" dark color="primary" />
      </div>
    </section>

    <!-- Kept visible when the light is off (greyed), so the values are not lost from sight -->
    <section class="cc-section" :class="{ 'cc-off': off }">
      <div class="cc-row">
        <div class="cc-fields">
          <q-input
            v-model.number="form.lightRangeMeters" :label="t('character.configDialog.light.rangeLabel')" :disable="off"
            type="number" :min="0" outlined dense dark color="primary"
            :rules="[(v) => v >= 0 || '≥ 0']" hide-bottom-space
          />
          <p class="cc-hint">{{ t('character.configDialog.light.rangeDesc') }}</p>
        </div>
        <div class="cc-fields">
          <q-input
            v-model.number="form.lightAttenuationMeters" :label="t('character.configDialog.light.attenuationLabel')" :disable="off"
            type="number" :min="0" outlined dense dark color="primary"
            :rules="[(v) => v >= 0 || '≥ 0']" hide-bottom-space
          />
          <p class="cc-hint">{{ t('character.configDialog.light.attenuationDesc') }}</p>
        </div>
      </div>
      <div class="cc-row">
        <div class="cc-fields">
          <q-input
            v-model.number="form.lightAngleDeg" :label="t('character.configDialog.light.angleLabel')" :disable="off"
            type="number" :min="0" :max="360" outlined dense dark color="primary"
            :rules="[(v) => (v >= 0 && v <= 360) || '0–360']" hide-bottom-space
          />
          <p class="cc-hint">{{ t('character.configDialog.light.angleDesc') }}</p>
        </div>
        <div class="cc-fields">
          <q-input
            v-model.number="form.lightVisibilityRange" :label="t('character.configDialog.light.visibilityLabel')" :disable="off"
            type="number" :min="0" :step="1" outlined dense dark color="primary"
          />
          <p class="cc-hint">{{ t('character.configDialog.light.visibilityDesc') }}</p>
        </div>
      </div>
      <div class="cc-row">
        <div class="cc-fields">
          <ColorField v-model="form.lightColorHex" :disable="off" :label="t('character.configDialog.light.colorLabel')" />
          <q-btn
            v-if="previousColor && previousColor !== form.lightColorHex"
            flat no-caps dense size="sm" icon="mdi-undo-variant"
            :label="t('game.lightDialog.previousColor')"
            class="cc-prev-color"
            @click="restoreColor"
          >
            <span class="cc-prev-swatch" :style="{ background: previousColor }" aria-hidden="true" />
          </q-btn>
          <p class="cc-hint">{{ t('character.configDialog.light.colorDesc') }}</p>
        </div>
        <div class="cc-fields">
          <q-select
            :model-value="form.lightAnimation" :label="t('character.configDialog.light.animationLabel')" :disable="off"
            :options="animationOptions"
            emit-value map-options
            outlined dense dark color="primary"
            options-dark popup-content-class="sg-pop"
            @update:model-value="pickAnimation"
          />
          <p class="cc-hint">{{ t('character.configDialog.light.animationDesc') }} {{ t('game.lightDialog.presetHint') }}</p>
        </div>
      </div>
      <div class="cc-anim">
        <LightAnimationPreview
          :color="form.lightColorHex" :animation="form.lightAnimation"
          :speed="form.lightAnimationSpeed" :strength="form.lightAnimationIntensity"
          :intensity="form.lightIntensity * 2" :active="!off"
        />
        <div v-if="form.lightAnimation !== 'none'" class="cc-anim-settings">
          <div class="cc-fields">
            <span class="cc-label">{{ t('character.configDialog.light.animSpeed') }}</span>
            <q-slider v-model.number="form.lightAnimationSpeed" :aria-label="t('character.configDialog.light.animSpeed')" :disable="off" :min="0" :max="1" :step="0.05" color="primary" dark />
          </div>
          <div class="cc-fields">
            <span class="cc-label">{{ t('character.configDialog.light.animStrength') }}</span>
            <q-slider v-model.number="form.lightAnimationIntensity" :aria-label="t('character.configDialog.light.animStrength')" :disable="off" :min="0" :max="1" :step="0.05" color="primary" dark />
          </div>
          <p class="cc-hint">{{ t('character.configDialog.light.animSettingsDesc') }}</p>
        </div>
      </div>
      <div class="cc-fields">
        <span class="cc-label">{{ t('character.configDialog.light.intensityLabel') }}</span>
        <div class="cc-slider">
          <q-slider v-model.number="form.lightIntensity" :aria-label="t('character.configDialog.light.intensityLabel')" :disable="off" :min="0" :max="1" :step="0.05" color="primary" dark />
          <q-input v-model.number="form.lightIntensity" :aria-label="t('character.configDialog.light.intensityLabel')" :disable="off" dense outlined dark color="primary" type="number" step="0.05" />
        </div>
        <p class="cc-hint">{{ t('character.configDialog.light.intensityDesc') }}</p>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { CharacterConfigForm } from './characterConfigForm';
import LightAnimationPreview from 'src/components/game/lights/LightAnimationPreview.vue';
import ColorField from 'src/components/form/ColorField.vue';
import { LIGHT_ANIMATIONS, LIGHT_PRESETS, type LightAnimation } from 'src/pixi/lightAnimations';

const form = defineModel<CharacterConfigForm>('form', { required: true });
const { t } = useI18n();
const off = computed(() => !form.value.lightEnabled);

/** Colour replaced by the last preset, offered back in one click. */
const previousColor = ref<string | null>(null);

/** Picking an animation applies its preset: colour, speed, strength (range and intensity kept). */
function pickAnimation(kind: LightAnimation) {
  const preset = LIGHT_PRESETS[kind];
  if (preset.color && preset.color !== form.value.lightColorHex) {
    previousColor.value ??= form.value.lightColorHex;
    form.value.lightColorHex = preset.color;
  }
  form.value.lightAnimation = kind;
  form.value.lightAnimationSpeed = preset.speed;
  form.value.lightAnimationIntensity = preset.strength;
}

function restoreColor() {
  if (previousColor.value) form.value.lightColorHex = previousColor.value;
  previousColor.value = null;
}

const animationOptions = computed(() =>
  LIGHT_ANIMATIONS.map((value) => ({
    value,
    label: t(`character.configDialog.light.anim${value.charAt(0).toUpperCase()}${value.slice(1)}`),
  })),
);
</script>

<style scoped lang="scss">
@use './char-form';

.cc-anim { display: flex; align-items: center; gap: 16px; margin-bottom: 12px; }
.cc-prev-color { align-self: flex-start; color: var(--sd-ink-muted, #9aa3b5); }
.cc-prev-swatch { display: inline-block; width: 12px; height: 12px; margin-left: 6px; border-radius: 3px; border: 1px solid rgba(255, 255, 255, 0.25); }
.cc-anim-settings { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
</style>
