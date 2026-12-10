<template>
  <section ref="root" class="home-worlds" :aria-labelledby="`${uid}-title`">
    <div class="home-head">
      <h2 :id="`${uid}-title`">{{ t('home.worlds.title') }}</h2>
      <span class="rule" aria-hidden="true" />
      <router-link v-if="worlds.length" :to="{ name: 'world' }" class="more">{{ t('home.worlds.all') }}</router-link>
    </div>
    <div class="worlds">
      <article v-for="w in worlds.slice(0, MAX)" :key="w.id" class="world tilt">
        <AmbianceScene :ambiance="w.ambiance" :cover-url="w.coverId ? mediaUrl(w.coverId, true) : null" mini />
        <span class="seuil-chip" :class="w.owned ? 'seuil-chip--gm' : 'seuil-chip--player'">
          <q-icon v-if="w.owned" name="mdi-crown" size="12px" />{{ w.owned ? t('home.worlds.yours') : t('home.worlds.shared') }}
        </span>
        <h3><router-link :to="{ name: 'worldDetail', params: { id: w.id } }">{{ w.name }}</router-link></h3>
        <p v-if="w.description">{{ w.description }}</p>
        <div class="stats">
          <span><b>{{ w.campaigns }}</b>{{ t('home.worlds.campaigns', w.campaigns) }}</span>
          <span><b>{{ w.lore }}</b>{{ t('home.worlds.lore', w.lore) }}</span>
          <span><b>{{ w.events }}</b>{{ t('home.worlds.events', w.events) }}</span>
        </div>
        <span class="glare" aria-hidden="true" />
      </article>
      <button type="button" class="world world--new" @click="$emit('new-world')">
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
import AmbianceScene from 'src/components/ambiance/AmbianceScene.vue';
import type { AmbianceKey } from 'src/ambiances/catalog';
import { mediaUrl } from 'src/utils/mediaUrl';
import { useTilt } from 'src/composables/useTilt';

export interface HomeWorld {
  id: string;
  name: string;
  description: string;
  owned: boolean;
  coverId: string | null;
  /** Scenery when the world has no cover: the ambiance of its latest table. */
  ambiance: AmbianceKey;
  campaigns: number;
  lore: number;
  events: number;
}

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
.more { display: inline-flex; align-items: center; min-height: 44px; color: var(--gold); font-family: var(--font-display); font-size: 1rem; text-decoration: none; }
.more:hover { text-decoration: underline; text-underline-offset: 4px; }

.worlds { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 24px; }
.world {
  position: relative; height: 300px; border-radius: 8px; overflow: hidden; isolation: isolate;
  border: 1px solid var(--line-soft); display: flex; flex-direction: column; justify-content: flex-end; padding: 24px;
  transform-style: preserve-3d; transition: border-color 0.2s, transform 0.25s var(--ease-out);
}
.world > :deep(.amb-scene) { z-index: -2; transition: transform 0.8s var(--ease-out); }
.world:hover > :deep(.amb-scene) { transform: scale(1.06); }
.world::after { content: ''; position: absolute; inset: 0; z-index: -1; background: linear-gradient(0deg, rgba(4, 8, 15, 0.96) 0%, rgba(4, 8, 15, 0.55) 48%, rgba(4, 8, 15, 0) 78%); }
.world:hover { border-color: var(--gold-line); }
.world:focus-within { border-color: var(--gold); }
.world .seuil-chip { position: absolute; top: 16px; left: 16px; }
.world h3 { margin: 0 0 4px; font-size: 2rem; line-height: 1.1; color: var(--ink); }
.world h3 a { color: inherit; text-decoration: none; }
.world h3 a::after { content: ''; position: absolute; inset: 0; z-index: 1; }
.world h3 a:focus-visible { box-shadow: none; }
.world p {
  margin: 0 0 16px; color: #C9D3E8;
  display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
}
.stats { display: flex; gap: 24px; font-size: 0.75rem; color: var(--ink-muted); }
.stats b { display: block; font-family: var(--font-display); font-weight: 400; font-size: 1.5rem; color: var(--gold); line-height: 1; }
.glare {
  position: absolute; inset: 0; border-radius: inherit; pointer-events: none; opacity: 0; transition: opacity 0.2s;
  background: radial-gradient(circle at var(--gx, 50%) var(--gy, 50%), rgba(255, 255, 255, 0.18), transparent 60%);
}
.world:hover .glare { opacity: 1; }
.world--new {
  border: 2px dashed var(--gold-line); justify-content: center; align-items: center; text-align: center; cursor: pointer;
  color: var(--gold); font: inherit;
  background: repeating-linear-gradient(45deg, transparent 0 14px, rgba(253, 200, 0, 0.04) 14px 28px);
}
.world--new::after { display: none; }
.world--new h3 { font-size: 1.5rem; margin-top: 8px; color: var(--ink); }
.world--new p { color: var(--ink-muted); }
@media (max-width: 1200px) {
  .worlds { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 760px) {
  .worlds { grid-template-columns: 1fr; }
}
</style>
