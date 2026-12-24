<template>
  <div class="mark" :class="{ 'mark--still': reduced, 'mark--compact': compact }" :style="{ '--pace': pace }" :aria-hidden="decorative || undefined">
    <svg class="emblem" viewBox="0 0 132 132" aria-hidden="true">
      <circle class="ring" cx="66" cy="66" r="60" />
      <circle class="ring ring--inner" cx="66" cy="66" r="52" />
      <path class="moon" d="M78 28a38 38 0 1 0 24 66A31 31 0 0 1 78 28z" />
      <path class="star" d="M42 42l2.5 5.5 6 .8-4.4 4.1 1.1 6-5.2-3-5.2 3 1.1-6-4.4-4.1 6-.8z" />
    </svg>
    <!-- A page with its own title shows the name as decoration only. -->
    <component :is="decorative ? 'div' : 'h1'" :id="titleId" class="wordmark" :aria-label="decorative ? undefined : APP_NAME">
      <span v-for="(ch, i) in WORD" :key="i" :style="{ '--i': i }" aria-hidden="true">{{ ch }}</span>
    </component>
  </div>
</template>

<script setup lang="ts">
import { APP_NAME } from 'src/config/appName';
import { useReducedMotion } from 'src/composables/ui/useReducedMotion';

/**
 * The mark of the doors: the moon emblem draws itself, then the name letter by
 * letter. `pace` scales the whole timeline (1 = entry screen, smaller = faster).
 */
withDefaults(defineProps<{ pace?: number; titleId?: string; compact?: boolean; decorative?: boolean }>(), { pace: 1, compact: false, decorative: false });

const WORD = [...APP_NAME.toUpperCase()];
const { reduced } = useReducedMotion();
</script>

<style scoped>
.mark { display: flex; flex-direction: column; align-items: center; gap: 24px; }
.emblem { width: 132px; height: 132px; }
.ring {
  fill: none; stroke: var(--gold); stroke-width: 1.5; stroke-dasharray: 380; stroke-dashoffset: 380;
  animation: mark-draw calc(2.2s * var(--pace)) calc(0.2s * var(--pace)) var(--ease-out) forwards;
}
.ring--inner { animation-delay: calc(0.6s * var(--pace)); stroke-opacity: 0.5; }
.moon { fill: var(--gold); opacity: 0; transform-origin: 50% 50%; animation: mark-moon calc(1.4s * var(--pace)) calc(1.2s * var(--pace)) var(--ease-out) forwards; }
.star { fill: #FFFFFF; opacity: 0; animation: mark-twinkle 1s calc(2s * var(--pace)) ease forwards; }
@keyframes mark-draw { to { stroke-dashoffset: 0; } }
@keyframes mark-moon { from { opacity: 0; transform: rotate(-40deg) scale(0.6); } to { opacity: 1; transform: none; } }
@keyframes mark-twinkle { 0% { opacity: 0; } 60% { opacity: 1; } 80% { opacity: 0.5; } 100% { opacity: 1; } }

.wordmark {
  font-family: var(--font-display); font-weight: 400;
  /* One line whatever the name: it may be wider than the panel under it, not than the phone. */
  white-space: nowrap;
  font-size: clamp(min(3rem, 12vw), 8vw, 6rem); letter-spacing: 0.18em; line-height: 1; margin: 0; color: var(--ink);
  /* The last letter's spacing would push the word off centre. */
  margin-right: -0.18em;
}
.wordmark span {
  display: inline-block; opacity: 0; transform: translateY(20px);
  animation: mark-letter 1s var(--ease-out) forwards;
  animation-delay: calc((1.4s + var(--i) * 90ms) * var(--pace));
}
.wordmark span:nth-child(n + 4) { color: var(--gold); }
@keyframes mark-letter { to { opacity: 1; transform: none; } }

/* Smaller, for a page that holds a form under it. */
.mark--compact { gap: 16px; }
.mark--compact .emblem { width: 96px; height: 96px; }
.mark--compact .wordmark { font-size: clamp(min(2.5rem, 12vw), 6vw, 4.25rem); }

/* Less motion: drawn at once. */
.mark--still * { animation: none !important; }
.mark--still .ring { stroke-dashoffset: 0; }
.mark--still .moon, .mark--still .star, .mark--still .wordmark span { opacity: 1; transform: none; }
</style>
