<template>
  <section class="chars-section">
    <!-- Header -->
    <div class="section-header">
      <div>
        <h3 class="section-title">Personnages</h3>
        <p class="section-sub">{{ characterStore.loreCharacters.length }} personnage{{ characterStore.loreCharacters.length > 1 ? 's' : '' }}</p>
      </div>
    </div>

    <!-- Loading -->
    <div v-if="characterStore.loreCharacters.length === 0 && loading" class="empty-state column items-center">
      <q-spinner-grid color="accent" size="2.5rem" />
    </div>

    <!-- Empty -->
    <div v-else-if="characterStore.loreCharacters.length === 0" class="empty-state column items-center q-gutter-md">
      <div class="empty-icon-wrap">
        <q-icon name="person" size="3rem" color="grey-8" />
      </div>
      <div class="empty-text">
        <div class="empty-title">Aucun personnage du lore</div>
        <div class="empty-sub">Activez "Fait partie de l'histoire" dans la fiche d'un personnage.</div>
      </div>
    </div>

    <!-- Grille -->
    <div v-else class="chars-grid">
      <div
        v-for="character in characterStore.loreCharacters"
        :key="character.id"
        class="char-card"
        @click="openCharacter(character)"
      >
        <!-- Portrait -->
        <div class="char-portrait">
          <img
            v-if="character.mediaFileId"
            :src="`${apiBase}/media/file/${character.mediaFileId}?thumbnail=true`"
            :alt="character.name"
            class="portrait-img"
          />
          <div v-else class="portrait-placeholder">
            <q-icon name="person" size="2.5rem" color="grey-7" />
          </div>
          <div class="portrait-gradient" />
        </div>

        <!-- Nom -->
        <div class="char-body">
          <div class="char-name">{{ character.name }}</div>
          <div class="char-type">{{ character.type?.name }}</div>
        </div>

        <!-- Badge lore visible -->
        <div v-if="isOwner && character.isLore" class="lore-badge">
          <q-icon name="menu_book" size="11px" />
          Lore
        </div>
      </div>
    </div>

    <!-- Vue détail personnage -->
    <q-dialog v-model="detailOpen" maximized transition-show="slide-up" transition-hide="slide-down">
      <div class="char-detail-root">
        <!-- Topbar -->
        <div class="detail-topbar">
          <button class="topbar-back" @click="detailOpen = false">
            <q-icon name="arrow_back" size="18px" />
            Retour
          </button>
          <div class="topbar-title">{{ activeCharacter?.name }}</div>
          <div style="width: 80px" />
        </div>

        <!-- Contenu -->
        <div class="detail-scroll">
          <!-- Hero -->
          <div class="char-hero">
            <div
              class="hero-bg"
              :style="activeCharacter?.mediaFileId ? `background-image: url('${apiBase}/media/file/${activeCharacter.mediaFileId}')` : ''"
            />
            <div class="hero-overlay" />
            <div class="hero-content">
              <div class="hero-portrait-wrap">
                <img
                  v-if="activeCharacter?.mediaFileId"
                  :src="`${apiBase}/media/file/${activeCharacter.mediaFileId}?thumbnail=true`"
                  class="hero-portrait"
                />
                <div v-else class="hero-portrait hero-portrait--empty">
                  <q-icon name="person" size="3rem" color="grey-6" />
                </div>
              </div>
              <div class="hero-meta">
                <h2 class="hero-name">{{ activeCharacter?.name }}</h2>
                <span class="hero-type">{{ activeCharacter?.type?.name }}</span>
              </div>
            </div>
          </div>

          <!-- Articles lore du personnage -->
          <div class="char-lore-section">
            <LoreSection
              v-if="activeCharacter"
              :worldId="worldId"
              :isOwner="isOwner"
              :characterId="activeCharacter.id"
            />
          </div>
        </div>
      </div>
    </q-dialog>
  </section>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { CharacterStore } from 'src/stores/character';
import type { CharacterDto } from 'src/interfaces/api/world/characterDto';
import LoreSection from './LoreSection.vue';
import { api } from 'src/boot/axios';

const props = defineProps<{
  worldId: string;
  isOwner: boolean;
}>();

const characterStore = CharacterStore();
const loading = ref(true);
const detailOpen = ref(false);
const activeCharacter = ref<CharacterDto | null>(null);

const apiBase = api.defaults.baseURL ?? '';

onMounted(async () => {
  if (props.isOwner) {
    await characterStore.fetchAllByWorld(props.worldId);
  } else {
    await characterStore.fetchLoreByWorld(props.worldId);
  }
  loading.value = false;
});

function openCharacter(character: CharacterDto) {
  activeCharacter.value = character;
  detailOpen.value = true;
}
</script>

<style scoped lang="scss">
.chars-section {
  color: var(--color-text-primary);
}

.section-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  margin-bottom: 28px;
}

.section-title {
  font-family: 'Gloock', serif;
  font-size: 1.5rem;
  font-weight: 400;
  color: var(--color-text-primary);
  margin: 0 0 2px;
}

.section-sub {
  font-size: 0.78rem;
  color: var(--color-text-muted);
  margin: 0;
}

.empty-state {
  padding: 80px 0;
  text-align: center;
}

.empty-icon-wrap {
  width: 72px;
  height: 72px;
  border-radius: 50%;
  background: var(--color-bg-subtle);
  border: 1px solid var(--color-border);
  display: flex;
  align-items: center;
  justify-content: center;
}

.empty-title {
  font-family: 'Gloock', serif;
  font-size: 1.1rem;
  color: var(--color-text-secondary);
}

.empty-sub {
  font-size: 0.82rem;
  color: var(--color-text-muted);
  margin-top: 4px;
}

@media (hover: none) {
  .char-card:hover { transform: none; }
}

// ---- Grille ----
.chars-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 20px;

  @media (max-width: 599px) {
    grid-template-columns: repeat(2, 1fr);
    gap: 12px;
  }
}

// ---- Card ----
.char-card {
  background: var(--color-bg-elevated);
  border: 1px solid var(--color-border);
  box-shadow: 0 2px 12px rgba(99, 102, 241, 0.08), 0 1px 4px rgba(0, 0, 0, 0.04);
  border-radius: var(--radius-md);
  overflow: hidden;
  cursor: pointer;
  position: relative;
  transition: all 200ms cubic-bezier(0.25, 0.8, 0.5, 1);

  &:hover {
    border-color: var(--color-border-hover);
    transform: translateY(-3px);
    box-shadow: 0 8px 28px rgba(99, 102, 241, 0.14), 0 2px 8px rgba(0, 0, 0, 0.06);
  }
}

.char-portrait {
  position: relative;
  height: 200px;
  overflow: hidden;
}

.portrait-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.portrait-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #1E1B4B 0%, #2D1B69 100%);
}

.portrait-gradient {
  position: absolute;
  inset: 0;
  background: linear-gradient(to bottom, transparent 40%, rgba(255, 255, 255, 0.08) 100%);
}

.char-body {
  padding: 12px 14px 14px;
}

.lore-badge {
  position: absolute;
  top: 10px;
  right: 10px;
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 0.6rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--color-accent);
  background: var(--color-accent-dim);
  border: 1px solid rgba(245, 158, 11, 0.30);
  border-radius: var(--radius-sm);
  padding: 3px 7px;
}

.char-name {
  font-family: 'Gloock', serif;
  font-size: 1rem;
  font-weight: 400;
  color: var(--color-text-primary);
  line-height: 1.3;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.char-type {
  font-size: 0.72rem;
  color: var(--color-primary);
  margin-top: 2px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

// ---- Detail dialog ----
.char-detail-root {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: var(--color-bg-base);
}

.detail-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 24px;
  background: var(--color-bg-surface);
  border-bottom: 1px solid var(--color-border);
  flex-shrink: 0;
  backdrop-filter: blur(12px) saturate(1.4);
  -webkit-backdrop-filter: blur(12px) saturate(1.4);
}

.topbar-back {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--color-text-muted);
  background: none;
  border: none;
  cursor: pointer;
  transition: color 150ms ease;
  width: 80px;

  &:hover { color: var(--color-text-secondary); }
}

.topbar-title {
  font-family: 'Gloock', serif;
  font-size: 1rem;
  color: var(--color-text-primary);
  text-align: center;
  flex: 1;
}

.detail-scroll {
  flex: 1;
  overflow-y: auto;
  background: var(--color-bg-base);

  &::-webkit-scrollbar { width: 5px; }
  &::-webkit-scrollbar-track { background: var(--color-bg-surface); }
  &::-webkit-scrollbar-thumb { background: rgba(99, 102, 241, 0.25); border-radius: 3px; }
}

// ---- Hero ----
.char-hero {
  position: relative;
  height: 280px;
  overflow: hidden;
}

.hero-bg {
  position: absolute;
  inset: 0;
  background-color: #1E1B4B;
  background-size: cover;
  background-position: center top;
  filter: blur(3px) brightness(0.4);
  transform: scale(1.05);
}

.hero-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(to bottom, rgba(15, 14, 26, 0.10) 0%, var(--color-bg-base) 100%);
}

.hero-content {
  position: relative;
  z-index: 1;
  height: 100%;
  display: flex;
  align-items: flex-end;
  padding: 0 48px 32px;
  gap: 24px;

  @media (max-width: 599px) {
    padding: 0 20px 24px;
    gap: 16px;
  }
}

.hero-portrait-wrap {
  flex-shrink: 0;
}

.hero-portrait {
  width: 96px;
  height: 96px;
  border-radius: 50%;
  object-fit: cover;
  border: 2px solid rgba(99, 102, 241, 0.40);

  &--empty {
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(30, 27, 75, 0.90);
  }
}

.hero-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.hero-name {
  font-family: 'Gloock', serif;
  font-size: 2rem;
  font-weight: 400;
  color: #EEF2FF;
  margin: 0;
  line-height: 1.1;

  @media (max-width: 599px) {
    font-size: 1.4rem;
  }
}

.hero-type {
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: #A5B4FC;
}

// ---- Lore section inside detail ----
.char-lore-section {
  padding: 40px 48px;
  max-width: 1100px;
  margin: 0 auto;

  @media (max-width: 1023px) {
    padding: 20px 20px 24px;
  }

  @media (max-width: 599px) {
    padding: 16px 16px 20px;
  }
}
</style>
