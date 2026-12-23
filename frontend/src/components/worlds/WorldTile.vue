<template>
  <article class="world-tile tilt">
    <AmbianceScene :ambiance="world.ambiance" :cover-url="world.coverId ? mediaUrl(world.coverId, true) : null" mini />
    <span class="seuil-chip" :class="world.owned ? 'seuil-chip--gm' : 'seuil-chip--player'">
      <q-icon v-if="world.owned" name="mdi-crown" size="12px" />{{ world.owned ? t('home.worlds.yours') : t('home.worlds.shared') }}
    </span>
    <!-- The owner's tools: shown on hover or keyboard focus, always on touch screens. -->
    <div v-if="manage && world.owned" class="tools">
      <q-btn flat round icon="mdi-cog" :aria-label="t('world.page.editOf', { name: world.name })" @click="$emit('edit', world)">
        <q-tooltip>{{ t('world.detail.manageBtn') }}</q-tooltip>
      </q-btn>
      <q-btn flat round icon="mdi-delete-outline" class="tool-delete" :aria-label="t('world.page.deleteOf', { name: world.name })" @click="$emit('delete', world)">
        <q-tooltip>{{ t('world.card.deleteTitle') }}</q-tooltip>
      </q-btn>
    </div>
    <h3><router-link :to="{ name: 'worldDetail', params: { id: world.id } }" @click="play('tick')">{{ world.name }}</router-link></h3>
    <p v-if="world.description">{{ world.description }}</p>
    <div class="stats">
      <span><b>{{ world.campaigns }}</b>{{ t('home.worlds.campaigns', world.campaigns) }}</span>
      <span><b>{{ world.lore }}</b>{{ t('home.worlds.lore', world.lore) }}</span>
      <span><b>{{ world.events }}</b>{{ t('home.worlds.events', world.events) }}</span>
    </div>
    <span class="glare" aria-hidden="true" />
  </article>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import AmbianceScene from 'src/components/ambiance/AmbianceScene.vue';
import { mediaUrl } from 'src/utils/mediaUrl';
import { useAmbianceSound } from 'src/ambiances/useAmbianceSound';
import type { HomeWorld } from 'src/composables/worlds/useWorlds';

/**
 * A world as a large illustrated tile (home page, worlds page): cover or the
 * scenery of its latest table, name, description, counts. The tilt comes from
 * `useTilt` on the parent (`.tilt`).
 */
withDefaults(defineProps<{ world: HomeWorld; manage?: boolean }>(), { manage: false });
defineEmits<{ edit: [world: HomeWorld]; delete: [world: HomeWorld] }>();

const { t } = useI18n();
const { play } = useAmbianceSound();
</script>

<style scoped>
.world-tile {
  position: relative; height: 300px; border-radius: 8px; overflow: hidden; isolation: isolate;
  border: 1px solid var(--line-soft); display: flex; flex-direction: column; justify-content: flex-end; padding: 24px;
  transform-style: preserve-3d; transition: border-color 0.2s, transform 0.25s var(--ease-out);
}
.world-tile > :deep(.amb-scene) { z-index: -2; transition: transform 0.8s var(--ease-out); }
.world-tile:hover > :deep(.amb-scene) { transform: scale(1.06); }
.world-tile::after { content: ''; position: absolute; inset: 0; z-index: -1; background: linear-gradient(0deg, rgba(4, 8, 15, 0.96) 0%, rgba(4, 8, 15, 0.55) 48%, rgba(4, 8, 15, 0) 78%); }
.world-tile:hover { border-color: var(--gold-line); }
.world-tile:focus-within { border-color: var(--gold); }
.seuil-chip { position: absolute; top: 16px; left: 16px; }
h3 { margin: 0 0 4px; font-size: 2rem; line-height: 1.1; color: var(--ink); }
h3 a { color: inherit; text-decoration: none; }
/* The whole tile is the link; the tools sit above it. */
h3 a::after { content: ''; position: absolute; inset: 0; z-index: 1; }
h3 a:focus-visible { box-shadow: none; }
p {
  margin: 0 0 16px; color: #C9D3E8;
  display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
}
.stats { display: flex; gap: 24px; font-size: 0.75rem; color: var(--ink-muted); }
.stats b { display: block; font-family: var(--font-display); font-weight: 400; font-size: 1.5rem; color: var(--gold); line-height: 1; }
.glare {
  position: absolute; inset: 0; border-radius: inherit; pointer-events: none; opacity: 0; transition: opacity 0.2s;
  background: radial-gradient(circle at var(--gx, 50%) var(--gy, 50%), rgba(255, 255, 255, 0.18), transparent 60%);
}
.world-tile:hover .glare { opacity: 1; }

.tools {
  position: absolute; z-index: 2; top: 8px; right: 8px; display: flex; gap: 4px;
  padding: 2px; border-radius: 99px; background: rgba(4, 8, 15, 0.72);
  opacity: 0; transition: opacity 0.2s;
}
.world-tile:hover .tools, .world-tile:focus-within .tools { opacity: 1; }
@media (hover: none) { .tools { opacity: 1; } }
.tools .q-btn { color: var(--ink) !important; }
.tools .q-btn:hover { color: var(--gold) !important; }
.tools .tool-delete:hover { color: #F87171 !important; }
</style>
