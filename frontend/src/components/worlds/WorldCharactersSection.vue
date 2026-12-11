<template>
  <section ref="root" class="chars-section" :aria-label="t('world.characters.title')">
    <div v-if="loading" class="chars-state" role="status">
      <q-spinner-dots color="primary" size="2.5rem" />
    </div>

    <div v-else-if="!characterStore.loreCharacters.length" class="seuil-list-empty">
      <p>{{ t('world.characters.emptyTitle') }}</p>
      <p class="hint">{{ t('world.characters.emptySub') }}</p>
    </div>

    <ul v-else class="chars-grid">
      <li v-for="c in characters" :key="c.id">
        <button type="button" class="char tilt" :aria-label="t('world.characters.open', { name: c.name })" @click="openCharacter(c.dto)">
          <span class="portrait" :style="c.portraitUrl ? undefined : { '--c': c.color }">
            <img v-if="c.portraitUrl" :src="c.portraitUrl" alt="" loading="lazy" />
            <span v-else class="initial" aria-hidden="true">{{ c.initial }}</span>
          </span>
          <span class="veil" aria-hidden="true" />
          <span class="meta">
            <span v-if="c.type" class="type">{{ c.type }}</span>
            <span class="name">{{ c.name }}</span>
            <span v-if="c.playedBy" class="played"><span class="dot" :style="{ background: c.color }" />{{ t('world.characters.playedBy', { name: c.playedBy }) }}</span>
          </span>
          <span class="glare" aria-hidden="true" />
        </button>
      </li>
    </ul>

    <!-- A character's page: portrait, then their lore -->
    <q-dialog v-model="detailOpen" maximized transition-show="slide-up" transition-hide="slide-down">
      <div class="char-detail">
        <div class="detail-bar">
          <q-btn flat no-caps icon="mdi-arrow-left" :label="t('common.back')" @click="detailOpen = false" />
          <span class="detail-bar-title">{{ activeCharacter?.name }}</span>
          <span class="detail-bar-end" />
        </div>
        <div class="detail-scroll">
          <div class="detail-hero">
            <span class="hero-portrait" :style="activeView?.portraitUrl ? undefined : { '--c': activeView?.color }">
              <img v-if="activeView?.portraitUrl" :src="activeView.portraitUrl" alt="" />
              <span v-else class="initial" aria-hidden="true">{{ activeView?.initial }}</span>
            </span>
            <div class="hero-meta">
              <span v-if="activeView?.type" class="type">{{ activeView.type }}</span>
              <h2>{{ activeCharacter?.name }}</h2>
              <span v-if="activeView?.playedBy" class="played">{{ t('world.characters.playedBy', { name: activeView.playedBy }) }}</span>
            </div>
          </div>
          <div class="detail-lore">
            <LoreSection v-if="activeCharacter" :world-id="worldId" :is-owner="isOwner" :character-id="activeCharacter.id" />
          </div>
        </div>
      </div>
    </q-dialog>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { CharacterStore } from 'src/stores/character';
import type { CharacterDto } from 'src/interfaces/api/world/characterDto';
import LoreSection from './LoreSection.vue';
import { mediaUrl } from 'src/utils/mediaUrl';
import { useTilt } from 'src/composables/useTilt';
import { colorFor, initialOf } from 'src/components/home/homeModel';

const props = withDefaults(defineProps<{
  worldId: string;
  isOwner: boolean;
  /** The world's owner: their characters (NPCs) are not "played by" anyone. */
  ownerId?: string | null;
  /** Players' colours by user id (initial portraits, "played by" dot). */
  colors?: Record<string, string>;
  /** The page already loaded the characters. */
  preloaded?: boolean;
}>(), { ownerId: null, colors: () => ({}), preloaded: false });

const { t } = useI18n();
const characterStore = CharacterStore();
const loading = ref(!props.preloaded);
const detailOpen = ref(false);
const activeCharacter = ref<CharacterDto | null>(null);
// One delegated listener on the section (the grid appears once loaded).
const root = ref<HTMLElement | null>(null);
useTilt(root);

interface CharacterView {
  id: string;
  dto: CharacterDto;
  name: string;
  type: string;
  initial: string;
  color: string;
  portraitUrl: string | null;
  playedBy: string | null;
}

function toView(c: CharacterDto): CharacterView {
  const ownerId = c.owner?.id ?? null;
  const img = c.mediaFileId ?? c.tokenMediaFileId ?? null;
  return {
    id: c.id,
    dto: c,
    name: c.name,
    type: c.type?.name ?? '',
    initial: initialOf(c.name),
    color: (ownerId && props.colors[ownerId]) || colorFor(ownerId ?? c.id, null),
    portraitUrl: img ? mediaUrl(img, true) : null,
    playedBy: ownerId && ownerId !== props.ownerId ? (c.owner?.pseudo ?? null) : null,
  };
}

const characters = computed(() => [...characterStore.loreCharacters]
  .sort((a, b) => a.name.localeCompare(b.name))
  .map(toView));
const activeView = computed(() => (activeCharacter.value ? toView(activeCharacter.value) : null));

onMounted(async () => {
  if (props.preloaded) return;
  if (props.isOwner) await characterStore.fetchAllByWorld(props.worldId);
  else await characterStore.fetchLoreByWorld(props.worldId);
  loading.value = false;
});

function openCharacter(character: CharacterDto) {
  activeCharacter.value = character;
  detailOpen.value = true;
}
</script>

<style scoped>
.chars-state { display: flex; justify-content: center; padding: 64px 0; }

.chars-grid {
  list-style: none; margin: 0; padding: 0;
  display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 24px;
}
.char {
  position: relative; display: block; width: 100%; aspect-ratio: 3 / 4;
  padding: 0; border: 1px solid var(--line-soft); border-radius: 8px; overflow: hidden; isolation: isolate;
  background: var(--night-1); cursor: pointer; font: inherit; color: inherit; text-align: left;
  transform-style: preserve-3d; transition: border-color 0.2s, transform 0.25s var(--ease-out);
}
.char:hover { border-color: var(--gold-line); }
.char:focus-visible { border-color: var(--gold); }
/* Without a picture: the initial in the player's colour, glowing on night. */
.portrait, .hero-portrait {
  --c: var(--gold);
  background: var(--night-2);
  background:
    radial-gradient(circle at 50% 38%, color-mix(in srgb, var(--c) 30%, transparent), transparent 62%),
    var(--night-2);
}
.portrait { position: absolute; inset: 0; z-index: -2; display: grid; place-items: center; }
.portrait img { width: 100%; height: 100%; object-fit: cover; transition: transform 0.8s var(--ease-out); }
.char:hover .portrait img { transform: scale(1.06); }
.initial { font-family: var(--font-display); font-size: 5rem; color: var(--c); line-height: 1; text-shadow: 0 0 32px rgba(0, 0, 0, 0.6); }
.portrait .initial { transform: translateY(-14%); }
.veil { position: absolute; inset: 0; z-index: -1; background: linear-gradient(0deg, rgba(4, 8, 15, 0.95) 0%, rgba(4, 8, 15, 0.5) 34%, rgba(4, 8, 15, 0) 60%); }
.meta { position: absolute; left: 16px; right: 16px; bottom: 16px; display: flex; flex-direction: column; gap: 4px; }
.type { font-family: var(--font-mono); font-size: 0.75rem; letter-spacing: 0.08em; text-transform: uppercase; color: var(--gold); }
.name { font-family: var(--font-display); font-size: 1.5rem; line-height: 1.1; color: var(--ink); overflow-wrap: anywhere; }
.played { display: inline-flex; align-items: center; gap: 6px; font-size: 0.75rem; color: #C9D3E8; }
.dot { width: 8px; height: 8px; border-radius: 50%; flex: none; }
.glare {
  position: absolute; inset: 0; pointer-events: none; opacity: 0; transition: opacity 0.2s;
  background: radial-gradient(circle at var(--gx, 50%) var(--gy, 50%), rgba(255, 255, 255, 0.16), transparent 60%);
}
.char:hover .glare { opacity: 1; }

/* --- A character's page --- */
.char-detail { display: flex; flex-direction: column; height: 100vh; background: var(--night-0); color: var(--ink); }
.detail-bar {
  display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 16px;
  padding: 8px 24px; background: var(--night-1); border-bottom: 1px solid var(--line-soft); flex-shrink: 0;
}
.detail-bar > .q-btn { justify-self: start; }
.detail-bar-title { font-family: var(--font-display); font-size: 1.1rem; }
.detail-scroll { flex: 1; overflow-y: auto; }
.detail-hero {
  display: flex; align-items: flex-end; gap: 32px;
  padding: 48px 48px 32px; max-width: 1240px; margin: 0 auto;
  border-bottom: 1px solid var(--line-soft);
}
.hero-portrait {
  width: 180px; aspect-ratio: 3 / 4; flex: none; border-radius: 8px; overflow: hidden;
  border: 1px solid var(--line); display: grid; place-items: center;
}
.hero-portrait img { width: 100%; height: 100%; object-fit: cover; }
.hero-meta { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.hero-meta h2 { margin: 0; font-size: clamp(2rem, 4vw, 3rem); line-height: 1.05; overflow-wrap: anywhere; }
.detail-lore { padding: 40px 48px 64px; max-width: 1240px; margin: 0 auto; }

@media (max-width: 760px) {
  .chars-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
  .name { font-size: 1.2rem; }
  .meta { left: 12px; right: 12px; bottom: 12px; }
  .detail-hero { padding: 24px 16px; gap: 16px; }
  .hero-portrait { width: 112px; }
  .detail-lore { padding: 24px 16px 96px; }
}
</style>
