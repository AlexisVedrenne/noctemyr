<template>
  <div class="form-section">
    <div class="field-label">{{ label }}</div>
    <div class="field-hint">{{ hint }}</div>
    <ColorField v-model="color" :aria-label="label" :disable="disable" class="q-mt-xs stage-color-field" />
  </div>
</template>

<script setup lang="ts">
/** Hex color of a stage setting: label, hint, then the shared colour field (typed, pasted or picked). */
import ColorField from 'src/components/form/ColorField.vue';

defineProps<{ label: string; hint: string; disable?: boolean }>();
const color = defineModel<string>({ required: true });
</script>

<style scoped lang="scss">
@use './stage-form';
.stage-color-field { max-width: 220px; }
</style>
