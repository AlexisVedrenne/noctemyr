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
      <!-- The stars stop while it fades: one still layer to composite. -->
      <SeuilSky :running="!leaving" />
      <div class="inner">
        <SeuilMark :title-id="`${uid}-title`" />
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
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import SeuilSky from 'src/components/seuil/SeuilSky.vue';
import SeuilMark from 'src/components/seuil/SeuilMark.vue';
import { useAmbianceSound } from 'src/ambiances/useAmbianceSound';
import { useReducedMotion } from 'src/composables/ui/useReducedMotion';
import { useThreshold } from 'src/composables/ui/useThreshold';

defineProps<{ name: string }>();
const emit = defineEmits<{
  /** The user crossed: the stage may come forward. */
  enter: [];
  /** The screen has faded out: remove it. */
  done: [];
}>();

const LEAVE_MS = 1300;
const { t } = useI18n();
const { reduced } = useReducedMotion();
const { enabled, setEnabled } = useAmbianceSound();
const { markSeen } = useThreshold();
const uid = `threshold-${Math.random().toString(36).slice(2, 8)}`;

const root = ref<HTMLElement | null>(null);
const leaving = ref(false);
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

onMounted(async () => {
  // The page behind does not scroll while the screen is up.
  document.documentElement.style.overflow = 'hidden';
  await nextTick();
  root.value?.querySelector<HTMLElement>('.actions button')?.focus();
});

onBeforeUnmount(() => {
  clearTimeout(timer);
  document.documentElement.style.overflow = '';
});
</script>

<style scoped>
.threshold {
  position: fixed; inset: 0; z-index: 5000;
  display: grid; place-items: center; text-align: center;
  background: #03060D;
  transition: opacity 1.2s ease, transform 1.4s var(--ease-out);
  will-change: opacity, transform;
}
/* Fades and steps forward (opacity + scale only: no animated blur). */
.threshold--leaving { opacity: 0; transform: scale(1.15); pointer-events: none; }
.inner { position: relative; display: flex; flex-direction: column; align-items: center; gap: 24px; padding: 32px; }

.tagline { font-family: var(--font-display); font-size: 1.25rem; color: var(--ink-muted); margin: 0; opacity: 0; animation: th-up 1s 2.4s var(--ease-out) forwards; }
.actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 16px; opacity: 0; animation: th-up 1s 2.9s var(--ease-out) forwards; }
.enter { min-height: 60px; padding: 0 16px; font-size: 1.15rem; }
.silent { min-height: 44px; color: var(--ink); background: rgba(4, 8, 15, 0.6); }
.hint { font-size: 0.75rem; color: var(--ink-muted); margin: 0; opacity: 0; animation: th-up 1s 3.3s ease forwards; }
@keyframes th-up { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }

/* Less motion: everything is there at once, the screen just goes away. */
.threshold--still,
.threshold--still .inner > * { animation: none !important; transition: none !important; }
.threshold--still .tagline,
.threshold--still .actions,
.threshold--still .hint { opacity: 1; transform: none; }
</style>
