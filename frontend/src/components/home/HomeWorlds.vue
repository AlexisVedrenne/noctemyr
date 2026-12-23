<template>
  <section ref="root" class="home-worlds" :aria-labelledby="`${uid}-title`">
    <div class="home-head">
      <h2 :id="`${uid}-title`">{{ t('home.worlds.title') }}</h2>
      <span class="rule" aria-hidden="true" />
      <router-link v-if="worlds.length" :to="{ name: 'world' }" class="more seuil-text-btn">{{ t('home.worlds.all') }}</router-link>
    </div>
    <div class="worlds">
      <WorldTile v-for="w in worlds.slice(0, MAX)" :key="w.id" :world="w" />
      <button type="button" class="world-new" @click="$emit('new-world')">
        <q-icon name="mdi-plus" size="40px" />
        <h3>{{ t('home.createWorld') }}</h3>
        <p>{{ t('home.worlds.createText') }}</p>
      </button>
    </div>
  </section>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import WorldTile from 'src/components/worlds/WorldTile.vue';
import { useTilt } from 'src/composables/ui/useTilt';
import type { HomeWorld } from 'src/composables/worlds/useWorlds';

defineProps<{ worlds: HomeWorld[] }>();
defineEmits<{ 'new-world': [] }>();

const MAX = 5;
const { t } = useI18n();
const uid = `worlds-${Math.random().toString(36).slice(2, 8)}`;
const root = ref<HTMLElement | null>(null);
useTilt(root);
</script>

<style scoped>
.home-head { display: flex; align-items: center; gap: 16px; margin-bottom: 24px; }
.home-head h2 { font-size: 2rem; margin: 0; line-height: 1.1; color: var(--ink); }
.rule { flex: 1; height: 1px; min-width: 40px; background: linear-gradient(90deg, var(--line), transparent); }
.more { display: inline-flex; align-items: center; min-height: 44px; color: var(--gold); font-family: var(--font-display); font-size: 1rem; text-decoration: none; --cartouche-inset: 6px -12px; }

.worlds { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 24px; }
.world-new {
  position: relative; height: 300px; border-radius: 8px; padding: 24px;
  display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; cursor: pointer;
  border: 2px dashed var(--gold-line); color: var(--gold); font: inherit;
  background: repeating-linear-gradient(45deg, transparent 0 14px, rgba(253, 200, 0, 0.04) 14px 28px);
  transition: border-color 0.2s;
}
.world-new:hover, .world-new:focus-visible { border-color: var(--gold); }
.world-new h3 { font-size: 1.5rem; margin: 8px 0 4px; line-height: 1.1; color: var(--ink); }
.world-new p { margin: 0; color: var(--ink-muted); }
@media (max-width: 1200px) {
  .worlds { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 760px) {
  .worlds { grid-template-columns: 1fr; }
}
</style>
