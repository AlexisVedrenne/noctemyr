<template>
  <div class="kn" @dblclick="reset">
    <q-knob
      :model-value="percent"
      :min="0"
      :max="100"
      :step="step"
      :size="`${size}px`"
      :thickness="0.2"
      :angle="45"
      track-color="grey-9"
      center-color="transparent"
      rounded
      show-value
      instant-feedback
      class="kn-knob"
      :aria-label="label"
      @update:model-value="onUpdate"
      @change="(v: number) => emit('change', v / 100)"
    >
      <span class="kn-val">{{ percent }}</span>
    </q-knob>
    <span class="kn-label">
      <q-icon v-if="icon" :name="icon" size="13px" />{{ label }}
    </span>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

/**
 * Volume knob (0..1) on Quasar's QKnob: drag around it, arrows / Page / Home / End (QKnob),
 * double-click = default value. `update:modelValue` while turning, `change` once it stops.
 */
const props = withDefaults(defineProps<{
  modelValue: number;
  label: string;
  icon?: string;
  size?: number;
  defaultValue?: number;
  /** In percent. */
  step?: number;
}>(), { icon: '', size: 56, defaultValue: 0.7, step: 5 });
const emit = defineEmits<{ 'update:modelValue': [value: number]; change: [value: number] }>();

const percent = computed(() => Math.round(Math.max(0, Math.min(1, props.modelValue)) * 100));

function onUpdate(v: number | null) {
  if (v !== null) emit('update:modelValue', v / 100);
}
function reset() {
  emit('update:modelValue', props.defaultValue);
  emit('change', props.defaultValue);
}
</script>

<style scoped>
.kn { display: flex; flex-direction: column; align-items: center; gap: 4px; min-width: 0; user-select: none; }
/* Gold value ring on a night disc; QKnob draws the ring with currentColor */
.kn-knob { color: var(--knob-color, #FDC800); border-radius: 50%; background: radial-gradient(circle, #0A1630 58%, transparent 60%); }
.kn-knob:focus-visible { outline: 2px solid var(--knob-color, #FDC800); outline-offset: 3px; }
/* QKnob draws the track only with a track-color (text-grey-9, !important): toned down here */
.kn-knob :deep(.q-circular-progress__track) { color: rgba(255, 255, 255, 0.12) !important; }
.kn-val {
  font-family: 'IBM Plex Mono', ui-monospace, monospace;
  font-size: 0.8125rem;
  color: #F3F5FA;
  font-variant-numeric: tabular-nums;
}
.kn-label {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: 'IBM Plex Mono', ui-monospace, monospace;
  font-size: 0.6875rem;
  color: var(--knob-muted, #AEB9D3);
}
</style>
