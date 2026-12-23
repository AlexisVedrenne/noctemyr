<template>
  <q-page class="lost" :class="{ 'lost--still': reduced }">
    <SeuilSky />

    <main class="lost-inner">
      <SeuilMark compact decorative :pace="0.45" />
      <p class="lost-code" aria-hidden="true">404</p>
      <h1 class="lost-title">{{ $t('notFound.title') }}</h1>
      <p class="lost-text">{{ $t('notFound.subtitle') }}</p>
      <q-btn
        unelevated no-caps
        color="primary"
        icon="mdi-home-outline"
        class="seuil-gleam lost-btn"
        :label="$t('notFound.homeBtn')"
        :to="{ name: 'home' }"
      />
    </main>
  </q-page>
</template>

<script setup lang="ts">
// Unknown address: the night sky and the emblem of the doors, one way back.
import SeuilSky from 'src/components/seuil/SeuilSky.vue';
import SeuilMark from 'src/components/seuil/SeuilMark.vue';
import { useReducedMotion } from 'src/composables/ui/useReducedMotion';

const { reduced } = useReducedMotion();
</script>

<style scoped>
.lost {
  position: relative;
  min-height: 100vh;
  overflow: hidden;
  background: #03060D;
  display: grid;
  place-items: center;
}
.lost-inner {
  position: relative;
  z-index: 1;
  width: min(480px, 100% - 32px);
  padding: 48px 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  text-align: center;
}
.lost-code {
  margin: 8px 0 0;
  font-family: var(--font-mono);
  font-size: 0.875rem;
  letter-spacing: 0.4em;
  color: var(--gold);
}
.lost-title {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 400;
  font-size: clamp(2rem, 6vw, 2.75rem);
  line-height: 1.1;
  color: var(--ink);
}
.lost-text { margin: 0; color: var(--ink-muted); }
.lost-btn { margin-top: 16px; min-height: 44px; }

/* The words come after the emblem, as on the doors. */
.lost-code, .lost-title, .lost-text, .lost-btn {
  opacity: 0;
  animation: lost-up 0.8s 0.9s var(--ease-out) forwards;
}
.lost--still .lost-code, .lost--still .lost-title, .lost--still .lost-text, .lost--still .lost-btn {
  opacity: 1;
  animation: none;
}
@keyframes lost-up {
  from { opacity: 0; transform: translateY(12px); }
  to { opacity: 1; transform: none; }
}
</style>
