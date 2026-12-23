<template>
  <q-page class="door" :class="{ 'door--scene': !!ambiance, 'door--still': reduced }">
    <!-- An invitation shows the table's own scenery; the other doors, the night sky. -->
    <template v-if="ambiance">
      <AmbianceScene :ambiance="ambiance" parallax />
      <div class="door-veil" aria-hidden="true" />
    </template>
    <SeuilSky v-else />

    <main class="door-inner" :style="{ width: `min(${width}, 100% - 32px)` }">
      <SeuilMark compact decorative :pace="0.45" />
      <section class="door-panel">
        <header class="auth-header">
          <h1 class="auth-title">{{ title }}</h1>
          <p v-if="subtitle" class="auth-subtitle">{{ subtitle }}</p>
        </header>
        <slot />
      </section>
      <LangSwitch dark />
    </main>
  </q-page>
</template>

<script setup lang="ts">
import AmbianceScene from 'src/components/ambiance/AmbianceScene.vue';
import SeuilSky from 'src/components/seuil/SeuilSky.vue';
import SeuilMark from 'src/components/seuil/SeuilMark.vue';
import LangSwitch from 'src/components/graphic/LangSwitch.vue';
import type { AmbianceKey } from 'src/ambiances/catalog';
import { useReducedMotion } from 'src/composables/ui/useReducedMotion';

/**
 * The doors of the app ("Le Seuil", SeuilLayout): sign-up, password reset, joining a
 * campaign. Night sky (or a campaign's scenery), the emblem, and a night panel.
 */
withDefaults(defineProps<{
  title: string;
  subtitle?: string;
  width?: string;
  /** Scenery behind the panel (an invitation: the campaign's ambiance). */
  ambiance?: AmbianceKey | null;
}>(), { subtitle: '', width: '460px', ambiance: null });

const { reduced } = useReducedMotion();
</script>

<style scoped>
.door {
  position: relative;
  min-height: 100vh;
  overflow: hidden;
  background: #03060D;
  display: grid;
  place-items: center;
}
.door-veil {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(ellipse 60% 70% at 50% 50%, rgba(4, 8, 15, 0.72) 0%, rgba(4, 8, 15, 0.35) 70%, rgba(4, 8, 15, 0.15) 100%),
    linear-gradient(0deg, rgba(4, 8, 15, 0.8) 0%, transparent 35%);
}
.door-inner {
  position: relative;
  z-index: 1;
  padding: 48px 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24px;
}
.door-panel {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 24px;
  background: rgba(10, 22, 48, 0.9);
  border: 1px solid var(--line);
  border-radius: 8px;
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.5);
  opacity: 0;
  animation: door-up 0.8s 1s var(--ease-out) forwards;
}
.auth-header { text-align: center; margin: 0 0 8px; }
.auth-title {
  font-family: var(--font-display);
  font-weight: 400;
  font-size: 1.75rem;
  line-height: 1.2;
  color: var(--ink);
  margin: 0 0 4px;
}
.auth-subtitle { margin: 0; font-size: 0.875rem; color: var(--ink-muted); }
@keyframes door-up { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
.door--still .door-panel { animation: none; opacity: 1; }
@media (max-width: 599px) {
  .door-inner { padding: 32px 0; }
}
</style>

<style>
/* Shared look of the forms inside an AuthShell (fields, banners, buttons, links). */
body.seuil .door-panel .auth-form {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
}
body.seuil .door-panel .q-field__control { background: var(--night-0); }
body.seuil .door-panel .q-field__prepend .q-icon { color: var(--gold); }
body.seuil .door-panel .auth-banner {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px 16px;
  border-radius: 4px;
  font-size: 0.875rem;
  line-height: 1.45;
}
body.seuil .door-panel .auth-banner--error { background: rgba(220, 38, 38, 0.15); border: 1px solid rgba(248, 113, 113, 0.45); color: #FCA5A5; }
body.seuil .door-panel .auth-banner--info { background: rgba(2, 80, 204, 0.22); border: 1px solid rgba(147, 184, 245, 0.4); color: #C9D9F7; }
/* The main button of a door: gold, like "Se connecter". */
body.seuil .door-panel .auth-submit {
  min-height: 52px;
  border-radius: 8px !important;
  background: var(--gold) !important;
  color: #111827 !important;
  font-size: 1.1rem;
  box-shadow: 0 4px 0 var(--gold-line);
}
body.seuil .door-panel .auth-submit:hover { background: var(--gold-hover) !important; box-shadow: 0 4px 0 var(--gold-line), 0 0 28px rgba(253, 200, 0, 0.35); }
body.seuil .door-panel .auth-link {
  text-align: center;
  font-size: 0.8125rem;
  color: var(--ink-muted);
  margin-top: 8px;
}
body.seuil .door-panel .auth-link .seuil-text-btn {
  color: var(--gold);
  font-family: var(--font-display);
  font-size: 0.95rem;
  text-decoration: none;
  margin: 0 12px;
  --cartouche-inset: -4px -12px;
}
</style>
