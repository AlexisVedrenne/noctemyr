<template>
  <section class="world-stage" :class="{ 'world-stage--still': reduced }" :aria-labelledby="titleId">
    <AmbianceScene class="world-scene" :ambiance="ambiance" :cover-url="coverUrl" parallax />
    <div class="veil" aria-hidden="true" />
    <div class="grain" aria-hidden="true" />

    <div class="world-stage-body">
      <div class="kicker">
        <span>{{ t('world.detail.kicker') }}</span>
        <span class="seuil-chip" :class="owned ? 'seuil-chip--gm' : 'seuil-chip--player'">
          <q-icon v-if="owned" name="mdi-crown" size="12px" />{{ owned ? t('home.worlds.yours') : t('home.worlds.shared') }}
        </span>
      </div>
      <h1 :id="titleId" class="title">{{ name }}</h1>
      <svg class="flourish" viewBox="0 0 280 18" aria-hidden="true">
        <path d="M0 9 H110 M170 9 H280 M140 1 L148 9 L140 17 L132 9 Z M118 9 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0 M154 9 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0" fill="none" stroke="currentColor" stroke-width="1.5" />
      </svg>
      <p v-if="description" class="pitch">{{ description }}</p>
      <div class="foot">
        <!-- Each number opens its tab. -->
        <ul class="numbers" :aria-label="t('world.detail.numbersLabel')">
          <li v-for="s in stats" :key="s.tab">
            <button type="button" class="number" @click="$emit('tab', s.tab)">
              <b>{{ s.value }}</b>{{ s.label }}
            </button>
          </li>
        </ul>
        <q-btn v-if="owned" outline no-caps icon="mdi-cog" class="edit" :label="t('world.detail.manageBtn')" @click="$emit('edit')" />
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import AmbianceScene from 'src/components/ambiance/AmbianceScene.vue';
import type { AmbianceKey } from 'src/ambiances/catalog';
import { useReducedMotion } from 'src/composables/ui/useReducedMotion';

export interface WorldStat {
  tab: string;
  value: number;
  label: string;
}

/**
 * A world's page header, in the home stage's language: its cover, or the animated
 * scenery of its latest campaign (the page plays that campaign's music), its name,
 * its description and its numbers in gold.
 */
defineProps<{
  name: string;
  description: string;
  owned: boolean;
  ambiance: AmbianceKey;
  coverUrl: string | null;
  stats: WorldStat[];
}>();
defineEmits<{ edit: []; tab: [tab: string] }>();

const { t } = useI18n();
const { reduced } = useReducedMotion();
const titleId = `world-title-${Math.random().toString(36).slice(2, 8)}`;
</script>

<style scoped>
.world-stage {
  position: relative;
  height: max(56vh, 480px);
  overflow: hidden;
  isolation: isolate;
  background: #000;
}
.world-scene { position: absolute; inset: 0; }
.veil {
  position: absolute; inset: 0; z-index: 2; pointer-events: none;
  background:
    linear-gradient(90deg, rgba(4, 8, 15, 0.92) 0%, rgba(4, 8, 15, 0.6) 36%, rgba(4, 8, 15, 0) 70%),
    linear-gradient(0deg, var(--night-0) 0%, rgba(4, 8, 15, 0.7) 22%, rgba(4, 8, 15, 0) 55%);
}
/* Film grain: still (an animated layer over the scenery costs too much). */
.grain {
  position: absolute; inset: 0; z-index: 3; pointer-events: none; opacity: 0.06;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
}

.world-stage-body {
  position: absolute; z-index: 5; left: 48px; right: 48px; bottom: 40px;
  max-width: 760px;
  animation: world-up 0.8s var(--ease-out) both;
}
@keyframes world-up { from { opacity: 0; transform: translateY(24px); } to { opacity: 1; transform: none; } }
.kicker {
  display: flex; align-items: center; gap: 16px; flex-wrap: wrap;
  font-size: 0.75rem; letter-spacing: 0.14em; text-transform: uppercase; color: var(--ink-muted);
}
.title {
  font-family: var(--font-display); font-weight: 400;
  font-size: clamp(2.6rem, 5vw, 4.5rem); line-height: 1.05;
  margin: 16px 0 8px; color: var(--ink);
  text-shadow: 0 4px 32px rgba(0, 0, 0, 0.6);
  overflow-wrap: anywhere;
}
.flourish { display: block; width: 280px; height: 18px; margin-bottom: 16px; color: var(--gold); }
.flourish path { stroke-dasharray: 320; stroke-dashoffset: 320; animation: world-draw 1.4s 0.4s var(--ease-out) forwards; }
@keyframes world-draw { to { stroke-dashoffset: 0; } }
.pitch {
  font-family: var(--font-display); font-size: 1.2rem; line-height: 1.5; color: #DCE3F2;
  margin: 0 0 24px; max-width: 56ch;
  display: -webkit-box; -webkit-line-clamp: 3; line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden;
}
.foot { display: flex; align-items: flex-end; gap: 32px; flex-wrap: wrap; }
.numbers { list-style: none; margin: 0; padding: 0; display: flex; gap: 8px 8px; flex-wrap: wrap; }
.number {
  display: flex; flex-direction: column; align-items: flex-start; gap: 2px;
  min-height: 44px; padding: 6px 12px; border-radius: 4px;
  background: none; border: 1px solid transparent; cursor: pointer;
  font: inherit; font-size: 0.75rem; color: var(--ink-muted);
  transition: border-color 0.2s, color 0.2s;
}
.number b { font-family: var(--font-display); font-weight: 400; font-size: 1.75rem; line-height: 1; color: var(--gold); }
.number:hover { border-color: var(--line); color: var(--ink); }
.edit { min-height: 44px; margin-left: auto; color: var(--ink); background: rgba(4, 8, 15, 0.6); }

/* Less motion: no entrance, the flourish drawn. */
.world-stage--still .world-stage-body, .world-stage--still .flourish path { animation: none; }
.world-stage--still .flourish path { stroke-dashoffset: 0; }

@media (max-width: 760px) {
  .world-stage { height: auto; min-height: 480px; display: flex; flex-direction: column; justify-content: flex-end; padding-top: 96px; }
  .world-stage-body { position: relative; inset: auto; padding: 0 16px 24px; }
  .pitch { font-size: 1rem; }
  .edit { margin-left: 0; }
}
</style>
