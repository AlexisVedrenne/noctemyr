<template>
  <div class="sky" aria-hidden="true">
    <canvas ref="canvasEl" class="sky-stars" />
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { Particles } from 'src/ambiances/particles';
import { useReducedMotion } from 'src/composables/ui/useReducedMotion';

/** The night of the doors (entry screen, sign-in): a deep blue and twinkling stars. */
const props = withDefaults(defineProps<{ running?: boolean }>(), { running: true });

const { reduced } = useReducedMotion();
const canvasEl = ref<HTMLCanvasElement | null>(null);
let stars: Particles | null = null;

const sync = () => {
  if (!stars) return;
  stars.setRunning(props.running && !reduced.value && !document.hidden);
};
const onResize = () => stars?.resize();

watch(() => [props.running, reduced.value], () => {
  sync();
  if (reduced.value) stars?.drawOnce();
});

onMounted(() => {
  if (!canvasEl.value) return;
  stars = new Particles(canvasEl.value, 'stars');
  stars.drawOnce();
  sync();
  window.addEventListener('resize', onResize);
  document.addEventListener('visibilitychange', sync);
});

onBeforeUnmount(() => {
  stars?.destroy();
  window.removeEventListener('resize', onResize);
  document.removeEventListener('visibilitychange', sync);
});
</script>

<style scoped>
.sky {
  position: absolute;
  inset: 0;
  background: radial-gradient(ellipse at 50% 60%, #0B1C44 0%, #03060D 70%);
}
.sky-stars { position: absolute; inset: 0; width: 100%; height: 100%; }
</style>
