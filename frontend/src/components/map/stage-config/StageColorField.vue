<template>
  <div class="form-section">
    <div class="field-label">{{ label }}</div>
    <div class="field-hint">{{ hint }}</div>
    <div class="color-picker-row q-mt-xs" :class="{ 'color-picker-disabled': disable }">
      <div class="color-swatch" :style="{ background: color }" />
      <span class="color-value">{{ color }}</span>
      <q-icon name="mdi-eyedropper" size="18px" class="color-trigger cursor-pointer">
        <q-popup-proxy v-if="!disable" cover transition-show="scale" transition-hide="scale">
          <q-color v-model="color" format-model="hex" default-view="palette" />
        </q-popup-proxy>
      </q-icon>
    </div>
  </div>
</template>

<script setup lang="ts">
/** Hex color with a swatch and a palette popup. */
defineProps<{ label: string; hint: string; disable?: boolean }>();
const color = defineModel<string>({ required: true });
</script>

<style scoped lang="scss">
@use './stage-form';
</style>
