<template>
  <Teleport to="body">
    <div
      ref="root"
      class="threshold"
      :class="{ 'threshold--leaving': leaving, 'threshold--still': reduced }"
      role="dialog"
      aria-modal="true"
      :aria-labelledby="`${uid}-title`"
      :aria-describedby="`${uid}-desc`"
      @keydown="onKey"
    >
      <canvas ref="starsEl" class="stars" aria-hidden="true" />
      <div class="inner">
        <svg class="emblem" viewBox="0 0 132 132" aria-hidden="true">
          <circle class="ring" cx="66" cy="66" r="60" />
          <circle class="ring ring--inner" cx="66" cy="66" r="52" />
          <path class="moon" d="M78 28a38 38 0 1 0 24 66A31 31 0 0 1 78 28z" />
          <path class="star" d="M42 42l2.5 5.5 6 .8-4.4 4.1 1.1 6-5.2-3-5.2 3 1.1-6-4.4-4.1 6-.8z" />
        </svg>
        <h1 :id="`${uid}-title`" class="wordmark" aria-label="Noctaris">
          <span v-for="(ch, i) in WORD" :key="i" :style="{ '--i': i }" aria-hidden="true">{{ ch }}</span>
        </h1>
        <p :id="`${uid}-desc`" class="tagline">{{ t('home.threshold.tagline', { name }) }}</p>
        <div class="actions">
          <q-btn unelevated no-caps color="primary" size="lg" class="seuil-gleam enter" :label="t('home.threshold.withSound')" @click="enter(true)" />
          <q-btn outline no-caps class="silent" :label="t('home.threshold.silent')" @click="enter(false)" />
        </div>
        <p class="hint">{{ t('home.threshold.hint') }}</p>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { Particles } from 'src/ambiances/particles';
import { useAmbianceSound } from 'src/ambiances/useAmbianceSound';
import { useReducedMotion } from 'src/composables/useReducedMotion';
import { useThreshold } from 'src/composables/useThreshold';

defineProps<{ name: string }>();
const emit = defineEmits<{
  /** The user crossed: the stage may come forward. */
  enter: [];
  /** The screen has faded out: remove it. */
  done: [];
}>();

const WORD = [...'NOCTARIS'];
const LEAVE_MS = 1300;
const { t } = useI18n();
const { reduced } = useReducedMotion();
const { enabled, setEnabled } = useAmbianceSound();
const { markSeen } = useThreshold();
const uid = `threshold-${Math.random().toString(36).slice(2, 8)}`;

const root = ref<HTMLElement | null>(null);
const starsEl = ref<HTMLCanvasElement | null>(null);
const leaving = ref(false);
let stars: Particles | null = null;
let timer = 0;

/**
 * "Franchir le seuil" turns the sound on (this click is the gesture the browser
 * waits for); "Entrer en silence" turns it off if it was on.
 */
function enter(withSound: boolean) {
  if (leaving.value) return;
  markSeen();
  if (withSound) setEnabled(true);
  else if (enabled.value) setEnabled(false);
  leaving.value = true;
  // The stars stop: the screen only fades now (one still layer to composite).
  stars?.setRunning(false);
  emit('enter');
  timer = window.setTimeout(() => emit('done'), reduced.value ? 0 : LEAVE_MS);
}

/** Focus stays on the two choices; Escape enters in silence. */
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') { e.preventDefault(); enter(false); return; }
  if (e.key !== 'Tab' || !root.value) return;
  const buttons = [...root.value.querySelectorAll<HTMLElement>('.actions button')];
  if (!buttons.length) return;
  e.preventDefault();
  const i = buttons.indexOf(document.activeElement as HTMLElement);
  buttons[(i + (e.shiftKey ? buttons.length - 1 : 1)) % buttons.length]?.focus();
}

const onResize = () => stars?.resize();
watch(reduced, (r) => { stars?.setRunning(!r); });

onMounted(async () => {
  // The page behind does not scroll while the screen is up.
  document.documentElement.style.overflow = 'hidden';
  window.addEventListener('resize', onResize);
  if (starsEl.value) {
    stars = new Particles(starsEl.value, 'stars');
    if (reduced.value) stars.drawOnce();
    stars.setRunning(!reduced.value);
  }
  await nextTick();
  root.value?.querySelector<HTMLElement>('.actions button')?.focus();
});

onBeforeUnmount(() => {
  clearTimeout(timer);
  stars?.destroy();
  window.removeEventListener('resize', onResize);
  document.documentElement.style.overflow = '';
});
</script>

<style scoped>
.threshold {
  position: fixed; inset: 0; z-index: 5000;
  display: grid; place-items: center; text-align: center;
  background: radial-gradient(ellipse at 50% 60%, #0B1C44 0%, #03060D 70%);
  transition: opacity 1.2s ease, transform 1.4s var(--ease-out);
  will-change: opacity, transform;
}
/* Fades and steps forward (opacity + scale only: no animated blur). */
.threshold--leaving { opacity: 0; transform: scale(1.15); pointer-events: none; }
.stars { position: absolute; inset: 0; width: 100%; height: 100%; }
.inner { position: relative; display: flex; flex-direction: column; align-items: center; gap: 24px; padding: 32px; }

.emblem { width: 132px; height: 132px; }
.ring { fill: none; stroke: var(--gold); stroke-width: 1.5; stroke-dasharray: 380; stroke-dashoffset: 380; animation: th-draw 2.2s 0.2s var(--ease-out) forwards; }
.ring--inner { animation-delay: 0.6s; stroke-opacity: 0.5; }
.moon { fill: var(--gold); opacity: 0; transform-origin: 50% 50%; animation: th-moon 1.4s 1.2s var(--ease-out) forwards; }
.star { fill: #FFFFFF; opacity: 0; animation: th-twinkle 1s 2s ease forwards; }
@keyframes th-draw { to { stroke-dashoffset: 0; } }
@keyframes th-moon { from { opacity: 0; transform: rotate(-40deg) scale(0.6); } to { opacity: 1; transform: none; } }
@keyframes th-twinkle { 0% { opacity: 0; } 60% { opacity: 1; } 80% { opacity: 0.5; } 100% { opacity: 1; } }

.wordmark {
  font-family: var(--font-display); font-weight: 400;
  font-size: clamp(3rem, 8vw, 6rem); letter-spacing: 0.18em; line-height: 1; margin: 0; color: var(--ink);
}
.wordmark span {
  display: inline-block; opacity: 0; transform: translateY(20px);
  animation: th-letter 1s var(--ease-out) forwards; animation-delay: calc(1.4s + var(--i) * 90ms);
}
.wordmark span:nth-child(n + 4) { color: var(--gold); }
@keyframes th-letter { to { opacity: 1; transform: none; } }
.tagline { font-family: var(--font-display); font-size: 1.25rem; color: var(--ink-muted); margin: 0; opacity: 0; animation: th-up 1s 2.4s var(--ease-out) forwards; }
.actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 16px; opacity: 0; animation: th-up 1s 2.9s var(--ease-out) forwards; }
.enter { min-height: 60px; padding: 0 16px; font-size: 1.15rem; }
.silent { min-height: 44px; color: var(--ink); background: rgba(4, 8, 15, 0.6); }
.hint { font-size: 0.75rem; color: var(--ink-muted); margin: 0; opacity: 0; animation: th-up 1s 3.3s ease forwards; }
@keyframes th-up { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }

/* Less motion: everything is there at once, the screen just goes away. */
.threshold--still,
.threshold--still * { animation: none !important; transition: none !important; }
.threshold--still .ring { stroke-dashoffset: 0; }
.threshold--still .moon,
.threshold--still .star,
.threshold--still .wordmark span,
.threshold--still .tagline,
.threshold--still .actions,
.threshold--still .hint { opacity: 1; transform: none; }
</style>
