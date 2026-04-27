<template>
  <q-page class="char-page">
    <!-- Header -->
    <div class="page-header">
      <h2 class="page-title text-gradient">Mes Personnages</h2>
      <p class="page-sub">{{ totalCount }} personnage{{ totalCount > 1 ? 's' : '' }} dans {{ groups.length }} univers{{ groups.length > 1 ? '' : '' }}</p>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="empty-state column items-center">
      <q-spinner-grid color="accent" size="3rem" />
    </div>

    <!-- Empty -->
    <div v-else-if="groups.length === 0" class="empty-state column items-center q-gutter-md">
      <div class="empty-icon-wrap">
        <q-icon name="mdi-account-group" size="3rem" color="grey-8" />
      </div>
      <div>
        <div class="empty-title">Aucun personnage</div>
        <div class="empty-sub">Rejoignez une campagne pour recevoir un personnage.</div>
      </div>
    </div>

    <!-- Groupes par univers -->
    <div v-else class="groups-wrap">
      <section v-for="group in groups" :key="group.worldId" class="world-group">
        <!-- World header -->
        <div class="world-header">
          <div class="world-header__line" />
          <span class="world-header__name">{{ group.worldName }}</span>
          <div class="world-header__line" />
        </div>

        <!-- Grille personnages -->
        <div class="chars-grid">
          <div
            v-for="character in group.characters"
            :key="character.id"
            class="char-card"
            @click="openCharacter(character, group.worldId)"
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

            <!-- Infos -->
            <div class="char-body">
              <div class="char-name">{{ character.name }}</div>
              <div class="char-type">{{ character.type?.name }}</div>
              <div class="char-campaign">{{ character.campaign?.name }}</div>
            </div>

            <!-- Badge lore -->
            <div v-if="character.isLore" class="lore-badge">
              <q-icon name="menu_book" size="12px" />
              Lore
            </div>
          </div>
        </div>
      </section>
    </div>

    <!-- Dialog détail personnage -->
    <q-dialog v-model="detailOpen" maximized transition-show="slide-up" transition-hide="slide-down">
      <div class="detail-root">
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
                <span class="hero-campaign">{{ activeCharacter?.campaign?.name }}</span>
              </div>
            </div>
          </div>

          <!-- Lore section — le joueur est toujours "owner" de ses propres histoires -->
          <div class="detail-lore">
            <LoreSection
              v-if="activeCharacter && activeWorldId"
              :worldId="activeWorldId"
              :isOwner="true"
              :characterId="activeCharacter.id"
            />
            <div v-else-if="activeCharacter && !activeWorldId" class="no-world-warn">
              <q-icon name="warning" color="warning" size="20px" />
              Impossible de charger le lore — univers introuvable.
            </div>
          </div>
        </div>
      </div>
    </q-dialog>
  </q-page>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { CharacterStore } from 'src/stores/character';
import type { CharacterDto } from 'src/interfaces/api/world/characterDto';
import LoreSection from 'src/components/worlds/LoreSection.vue';
import { api } from 'src/boot/axios';

interface WorldGroup {
  worldId: string;
  worldName: string;
  characters: CharacterDto[];
}

const characterStore = CharacterStore();
const loading = ref(true);
const detailOpen = ref(false);
const activeCharacter = ref<CharacterDto | null>(null);
const activeWorldId = ref<string | null>(null);

const apiBase = api.defaults.baseURL ?? '';

onMounted(async () => {
  await characterStore.fetchAll();
  loading.value = false;
});

const groups = computed<WorldGroup[]>(() => {
  const map = new Map<string, WorldGroup>();

  for (const char of characterStore.ownedCharacters) {
    const worldId = char.campaign?.worldId ?? char.campaign?.world?.id ?? '';
    const worldName = char.campaign?.world?.name ?? char.campaign?.name ?? 'Univers inconnu';
    if (!worldId) continue;

    if (!map.has(worldId)) {
      map.set(worldId, { worldId, worldName, characters: [] });
    }
    map.get(worldId)!.characters.push(char);
  }

  return [...map.values()].sort((a, b) => a.worldName.localeCompare(b.worldName));
});

const totalCount = computed(() =>
  groups.value.reduce((acc, g) => acc + g.characters.length, 0),
);

function openCharacter(character: CharacterDto, worldId: string) {
  activeCharacter.value = character;
  activeWorldId.value = worldId;
  detailOpen.value = true;
}
</script>

<style scoped lang="scss">
.char-page {
  background: #0a0704;
  min-height: 100vh;
  color: #f0e8d8;
  padding: 48px;

  @media (max-width: 768px) {
    padding: 24px 16px;
  }
}

// ---- Header ----
.page-header {
  margin-bottom: 48px;
}

.page-title {
  font-family: 'Gloock', serif;
  font-size: 2.2rem;
  font-weight: 400;
  margin: 0 0 6px;
  background: linear-gradient(135deg, #e55b13 0%, #c9a227 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

.page-sub {
  font-size: 0.85rem;
  color: #6b5740;
  margin: 0;
}

// ---- Empty ----
.empty-state {
  padding: 120px 0;
  text-align: center;
}

.empty-icon-wrap {
  width: 80px;
  height: 80px;
  border-radius: 50%;
  background: rgba(26, 18, 9, 0.8);
  border: 1px solid rgba(229, 91, 19, 0.12);
  display: flex;
  align-items: center;
  justify-content: center;
}

.empty-title {
  font-family: 'Gloock', serif;
  font-size: 1.1rem;
  color: #a08060;
}

.empty-sub {
  font-size: 0.82rem;
  color: #6b5740;
  margin-top: 4px;
}

// ---- Groups ----
.groups-wrap {
  display: flex;
  flex-direction: column;
  gap: 48px;
}

.world-group {}

// ---- World header ----
.world-header {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 24px;
}

.world-header__name {
  font-family: 'Gloock', serif;
  font-size: 1.1rem;
  font-weight: 400;
  color: #c9a227;
  white-space: nowrap;
  flex-shrink: 0;
}

.world-header__line {
  flex: 1;
  height: 1px;
  background: linear-gradient(to right, rgba(201, 162, 39, 0.25), transparent);

  &:first-child {
    background: linear-gradient(to left, rgba(201, 162, 39, 0.25), transparent);
  }
}

// ---- Grille ----
.chars-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 20px;
}

// ---- Card ----
.char-card {
  position: relative;
  background: rgba(26, 18, 9, 0.85);
  border: 1px solid rgba(229, 91, 19, 0.12);
  border-radius: 10px;
  overflow: hidden;
  cursor: pointer;
  transition: border-color 200ms ease, transform 200ms ease, box-shadow 200ms ease;

  &:hover {
    border-color: rgba(229, 91, 19, 0.35);
    transform: translateY(-4px);
    box-shadow: 0 8px 32px rgba(229, 91, 19, 0.12);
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
  background: linear-gradient(135deg, #1a0f08 0%, #2d1a0a 100%);
}

.portrait-gradient {
  position: absolute;
  inset: 0;
  background: linear-gradient(to bottom, transparent 40%, rgba(10, 7, 4, 0.85) 100%);
}

.char-body {
  padding: 10px 14px 12px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.char-name {
  font-family: 'Gloock', serif;
  font-size: 0.95rem;
  font-weight: 400;
  color: #f0e8d8;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.char-type {
  font-size: 0.7rem;
  color: #d18a47;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.char-campaign {
  font-size: 0.7rem;
  color: #6b5740;
  margin-top: 2px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

// ---- Badge lore ----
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
  color: #c9a227;
  background: rgba(201, 162, 39, 0.12);
  border: 1px solid rgba(201, 162, 39, 0.3);
  border-radius: 4px;
  padding: 3px 7px;
  backdrop-filter: blur(6px);
}

// ---- Detail dialog ----
.detail-root {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: #0a0704;
}

.detail-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 24px;
  background: rgba(13, 9, 5, 0.95);
  border-bottom: 1px solid rgba(229, 91, 19, 0.1);
  flex-shrink: 0;
  backdrop-filter: blur(8px);
}

.topbar-back {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.8rem;
  font-weight: 600;
  color: #6b5740;
  background: none;
  border: none;
  cursor: pointer;
  transition: color 150ms ease;
  width: 80px;

  &:hover { color: #a08060; }
}

.topbar-title {
  font-family: 'Gloock', serif;
  font-size: 1rem;
  color: #f0e8d8;
  text-align: center;
  flex: 1;
}

.detail-scroll {
  flex: 1;
  overflow-y: auto;
  background: #0a0704;

  &::-webkit-scrollbar { width: 5px; }
  &::-webkit-scrollbar-track { background: #080604; }
  &::-webkit-scrollbar-thumb { background: rgba(229, 91, 19, 0.2); border-radius: 3px; }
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
  background-color: #1a1209;
  background-size: cover;
  background-position: center top;
  filter: blur(3px) brightness(0.4);
  transform: scale(1.05);
}

.hero-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(to bottom, rgba(10, 7, 4, 0.1) 0%, #0a0704 100%);
}

.hero-content {
  position: relative;
  z-index: 1;
  height: 100%;
  display: flex;
  align-items: flex-end;
  padding: 0 48px 32px;
  gap: 24px;
}

.hero-portrait-wrap { flex-shrink: 0; }

.hero-portrait {
  width: 96px;
  height: 96px;
  border-radius: 50%;
  object-fit: cover;
  border: 2px solid rgba(229, 91, 19, 0.4);

  &--empty {
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(26, 18, 9, 0.9);
  }
}

.hero-meta {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.hero-name {
  font-family: 'Gloock', serif;
  font-size: 2rem;
  font-weight: 400;
  color: #f0e8d8;
  margin: 0;
  line-height: 1.1;
}

.hero-type {
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: #d18a47;
}

.hero-campaign {
  font-size: 0.72rem;
  color: #6b5740;
  margin-top: 2px;
}

// ---- Lore ----
.detail-lore {
  padding: 40px 48px;
  max-width: 1100px;
  margin: 0 auto;

  @media (max-width: 768px) {
    padding: 24px 16px;
  }
}

.no-world-warn {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #a08060;
  font-size: 0.85rem;
  padding: 20px 0;
}

.text-gradient {
  background: linear-gradient(135deg, #e55b13 0%, #c9a227 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}
</style>
