<template>
  <div ref="rootEl" class="amb-scene" :class="{ 'amb-scene--mini': mini, 'amb-scene--still': reduced }" aria-hidden="true">
    <div class="amb-sky" :style="{ background: scene.sky }" />
    <!-- A campaign cover replaces the drawn scenery; particles and music stay. -->
    <div v-if="coverUrl" ref="coverLayer" class="amb-layer amb-layer--cover" data-depth="0.02">
      <img :src="coverUrl" alt="" class="amb-cover" />
      <div class="amb-cover-shade" />
    </div>
    <template v-else>
      <!-- Static SVG from scenes.ts (constants, no user data). -->
      <div v-for="(layer, i) in layers" :key="i" class="amb-layer" :data-depth="layer.depth" v-html="layer.html" />
    </template>
    <canvas v-if="animated" ref="canvasEl" class="amb-canvas" />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { SCENES } from 'src/ambiances/scenes';
import type { AmbianceKey } from 'src/ambiances/catalog';
import { Particles } from 'src/ambiances/particles';
import { useReducedMotion } from 'src/composables/ui/useReducedMotion';

const props = withDefaults(defineProps<{
  ambiance: AmbianceKey;
  /** Small, still thumbnail: no animation, no particles. */
  mini?: boolean;
  /** Layers follow the pointer (depth). */
  parallax?: boolean;
  /** Campaign cover shown instead of the drawn scenery. */
  coverUrl?: string | null;
}>(), { mini: false, parallax: false, coverUrl: null });

// Less motion (system or profile setting): still particles, no depth, no scenery animation.
const { reduced } = useReducedMotion();
const animated = computed(() => !props.mini);

const scene = computed(() => SCENES[props.ambiance]);

// Gradient ids must be unique in the page: several scenes can show the same ambiance.
const uid = `a${Math.random().toString(36).slice(2, 8)}`;
const layers = computed(() => scene.value.layers.map((l) => ({
  depth: l.depth,
  html: l.html.replace(/id="([^"]+)"/g, `id="$1-${uid}"`).replace(/url\(#([^)]+)\)/g, `url(#$1-${uid})`),
})));

const rootEl = ref<HTMLElement | null>(null);
const canvasEl = ref<HTMLCanvasElement | null>(null);
let particles: Particles | null = null;
let visible = true;
let observer: IntersectionObserver | null = null;
let sizer: ResizeObserver | null = null;

// --- Particles: running only while on screen, in a visible tab, without reduced motion.
function updateRunning() {
  if (!particles) return;
  particles.setRunning(visible && !document.hidden && !reduced.value);
}
function startParticles() {
  particles?.destroy();
  particles = null;
  if (!canvasEl.value) return;
  particles = new Particles(canvasEl.value, scene.value.particles);
  if (reduced.value) particles.drawOnce();
  updateRunning();
}
const onVisibility = () => updateRunning();
const onResize = () => particles?.resize();

// --- Parallax: layers move by their depth; nothing is written when nothing moves.
let target = { x: 0, y: 0 };
let current = { x: 0, y: 0 };
let raf = 0;
let lastScroll = -1;
function onPointer(e: PointerEvent) {
  const r = rootEl.value?.getBoundingClientRect();
  if (!r) return;
  target = { x: ((e.clientX - r.left) / r.width) * 2 - 1, y: ((e.clientY - r.top) / r.height) * 2 - 1 };
}
function tick() {
  raf = requestAnimationFrame(tick);
  if (!visible || !rootEl.value || reduced.value) return;
  const dx = target.x - current.x, dy = target.y - current.y, scroll = window.scrollY;
  if (Math.abs(dx) < 0.0005 && Math.abs(dy) < 0.0005 && scroll === lastScroll) return;
  current = { x: current.x + dx * 0.06, y: current.y + dy * 0.06 };
  lastScroll = scroll;
  rootEl.value.querySelectorAll<HTMLElement>('.amb-layer').forEach((l) => {
    const d = Number(l.dataset.depth ?? 0);
    l.style.transform = `translate3d(${-current.x * d * 900}px, ${-current.y * d * 400 + scroll * d * 3}px, 0)`;
  });
}

onMounted(() => {
  if (!rootEl.value) return;
  observer = new IntersectionObserver(([entry]) => {
    visible = !!entry?.isIntersecting;
    updateRunning();
  });
  observer.observe(rootEl.value);
  document.addEventListener('visibilitychange', onVisibility);
  // The scene's own size (a dialog opening, a panel resizing), not only the window's.
  sizer = new ResizeObserver(onResize);
  sizer.observe(rootEl.value);
  startParticles();
  if (props.parallax && !props.mini) {
    window.addEventListener('pointermove', onPointer, { passive: true });
    raf = requestAnimationFrame(tick);
  }
});

watch(() => props.ambiance, () => startParticles(), { flush: 'post' });
watch(reduced, (r) => {
  updateRunning();
  if (r) particles?.drawOnce();
});

onBeforeUnmount(() => {
  observer?.disconnect();
  sizer?.disconnect();
  particles?.destroy();
  cancelAnimationFrame(raf);
  document.removeEventListener('visibilitychange', onVisibility);
  window.removeEventListener('pointermove', onPointer);
});
</script>

<style scoped>
.amb-scene {
  position: absolute;
  inset: 0;
  overflow: hidden;
  background: #000;
}
.amb-sky { position: absolute; inset: 0; }
.amb-layer {
  position: absolute;
  inset: -40px;
  will-change: transform;
}
.amb-scene--mini .amb-layer { inset: 0; will-change: auto; }
.amb-layer :deep(svg) {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
}
.amb-cover { width: 100%; height: 100%; object-fit: cover; display: block; }
.amb-cover-shade { position: absolute; inset: 0; background: linear-gradient(0deg, rgba(4, 8, 15, 0.55), rgba(4, 8, 15, 0.1) 60%); }
.amb-canvas { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }

/* Scenery animations: opacity or position of a whole layer only (GPU). */
.amb-layer :deep(.amb-flicker) { animation: amb-flicker 3s infinite; will-change: opacity; }
.amb-layer :deep(.amb-beam) { animation: amb-beam 9s ease-in-out infinite; will-change: opacity; }
.amb-layer :deep(.amb-pulse) { animation: amb-pulse 4s ease-in-out infinite; will-change: opacity; }
.amb-layer :deep(.amb-bob) { animation: amb-bob 7s ease-in-out infinite; will-change: transform; }
.amb-layer :deep(.amb-b) { animation-duration: 4.3s; animation-delay: -1.2s; }
.amb-layer :deep(.amb-beam.amb-b) { animation-duration: 9s; animation-delay: -4.5s; }
.amb-layer :deep(.amb-bob.amb-b) { animation-duration: 9s; animation-delay: -3s; }
.amb-layer :deep(.amb-drift) { position: absolute; inset: 0; width: 200%; animation: amb-drift 14s linear infinite; will-change: transform; }
.amb-layer :deep(.amb-drift.amb-slow) { animation-duration: 22s; }
.amb-layer :deep(.amb-drift.amb-reverse) { animation-direction: reverse; }
@keyframes amb-flicker { 0%, 100% { opacity: 1; } 42% { opacity: 0.85; } 44% { opacity: 0.45; } 46% { opacity: 0.95; } 70% { opacity: 0.75; } }
@keyframes amb-beam { 0%, 100% { opacity: 0.95; } 50% { opacity: 0.08; } }
@keyframes amb-pulse { 0%, 100% { opacity: 0.6; } 50% { opacity: 1; } }
@keyframes amb-bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-18px); } }
@keyframes amb-drift { to { transform: translateX(-50%); } }

/* Thumbnails stay still. */
.amb-scene--mini :deep(*) { animation: none !important; }
.amb-scene--still :deep(*) { animation: none !important; }
</style>
