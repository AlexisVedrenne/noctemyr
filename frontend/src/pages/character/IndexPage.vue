<template>
  <q-page class="chars-page">

    <!-- Ambient orbs -->
    <div class="page-orb page-orb--a" />
    <div class="page-orb page-orb--b" />

    <!-- Hero -->
    <section class="hero-section">
      <div class="hero-orb hero-orb--1" />
      <div class="hero-orb hero-orb--2" />
      <div class="hero-orb hero-orb--3" />

      <div class="hero-content">
        <p class="hero-eyebrow">{{ $t('character.page.eyebrow') }}</p>
        <h1 class="hero-title">{{ $t('character.page.title') }}</h1>
        <p class="hero-subtitle">{{ $t('character.page.subtitle') }}</p>

        <div class="hero-stats">
          <div class="hero-stat">
            <span class="hero-stat-value">{{ totalCount }}</span>
            <span class="hero-stat-label">{{ $t('character.page.statCharacters', totalCount) }}</span>
          </div>
          <div class="hero-stat-sep" />
          <div class="hero-stat">
            <span class="hero-stat-value">{{ groups.length }}</span>
            <span class="hero-stat-label">{{ $t('character.page.statWorlds', groups.length) }}</span>
          </div>
        </div>
      </div>
    </section>

    <!-- Loading -->
    <div v-if="loading" class="content-area content-area--center">
      <q-spinner-grid color="primary" size="2.5rem" />
    </div>

    <!-- Empty -->
    <div v-else-if="groups.length === 0" class="content-area">
      <div class="empty-state">
        <q-icon name="mdi-account-group" size="3rem" class="empty-icon q-mb-md" />
        <p class="empty-text q-mb-xs">{{ $t('character.page.emptyText') }}</p>
        <p class="empty-sub">{{ $t('character.page.emptySub') }}</p>
      </div>
    </div>

    <!-- Groups -->
    <div v-else class="content-area">
      <section v-for="group in groups" :key="group.worldId" class="world-group">

        <div class="world-header">
          <div class="world-header-line" />
          <div class="world-header-label">
            <q-icon name="mdi-earth" size="14px" />
            {{ group.worldName }}
          </div>
          <div class="world-header-line" />
        </div>

        <div class="chars-grid">
          <div
            v-for="character in group.characters"
            :key="character.id"
            class="char-card"
            role="button"
            tabindex="0"
            :aria-label="$t('character.page.open', { name: character.name })"
            @click="openCharacter(character, group.worldId)"
            @keydown.enter="openCharacter(character, group.worldId)"
          >
            <div class="char-portrait">
              <img
                v-if="character.mediaFileId"
                :src="mediaUrl(character.mediaFileId, true)"
                :alt="character.name"
                class="portrait-img"
              />
              <div v-else class="portrait-placeholder">
                <q-icon name="mdi-account" size="2.5rem" class="placeholder-icon" />
              </div>
              <div class="portrait-overlay" />
              <div v-if="character.isLore" class="lore-badge">
                <q-icon name="mdi-book-open-variant" size="11px" />
                {{ $t('character.page.loreBadge') }}
                <q-tooltip>{{ $t('character.page.loreBadgeTooltip') }}</q-tooltip>
              </div>
            </div>

            <div class="char-body">
              <div class="char-name">{{ character.name }}</div>
              <div class="char-type">{{ character.type?.name }}</div>
              <div class="char-campaign">{{ campaignNames(character) }}</div>
            </div>
          </div>
        </div>

      </section>
    </div>

    <!-- Dialog détail -->
    <q-dialog v-model="detailOpen" maximized transition-show="slide-up" transition-hide="slide-down">
      <div class="detail-root">

        <div class="detail-topbar">
          <button class="topbar-back" @click="detailOpen = false">
            <q-icon name="mdi-arrow-left" size="18px" />
            {{ $t('common.back') }}
          </button>
          <!-- Shared across several campaigns: pick the game to open -->
          <q-btn-dropdown
            v-if="(activeCharacter?.campaigns?.length ?? 0) > 1"
            unelevated rounded no-caps dense
            color="primary"
            icon="mdi-play"
            class="topbar-play"
            :label="$t('character.page.openGame')"
          >
            <q-list dense>
              <q-item
                v-for="c in activeCharacter?.campaigns ?? []"
                :key="c.id"
                v-close-popup
                clickable
                :to="{ name: 'gameCampaign', params: { id: c.id } }"
              >
                <q-item-section>{{ c.name }}</q-item-section>
              </q-item>
            </q-list>
          </q-btn-dropdown>
          <q-btn
            v-else-if="activeCharacter?.campaign?.id"
            unelevated rounded no-caps dense
            color="primary"
            icon="mdi-play"
            class="topbar-play"
            :label="$t('character.page.openGame')"
            :to="{ name: 'gameCampaign', params: { id: activeCharacter.campaign.id } }"
          />
        </div>

        <div class="detail-scroll">
          <div class="char-hero">
            <div
              class="hero-bg"
              :style="activeCharacter?.mediaFileId
                ? `background-image: url('${mediaUrl(activeCharacter.mediaFileId)}')`
                : ''"
            />
            <div class="hero-overlay" />
            <div class="char-hero-content">
              <div class="hero-portrait-wrap">
                <img
                  v-if="activeCharacter?.mediaFileId"
                  :src="mediaUrl(activeCharacter.mediaFileId, true)"
                  class="hero-portrait"
                />
                <div v-else class="hero-portrait hero-portrait--empty">
                  <q-icon name="mdi-account" size="3rem" style="color: rgba(165,180,252,0.50)" />
                </div>
              </div>
              <div class="hero-meta">
                <h2 class="hero-name">{{ activeCharacter?.name }}</h2>
                <span class="hero-type">{{ activeCharacter?.type?.name }}</span>
                <span class="hero-campaign">{{ activeCharacter?.campaign?.name }}</span>
              </div>
            </div>
          </div>

          <!-- Read-only sheet: editing happens in the game, where the campaign rules apply -->
          <section v-if="activeCharacter" class="detail-sheet" :aria-label="$t('character.page.sheetTitle')">
            <div class="detail-sheet-head">
              <h3 class="detail-sheet-title">{{ $t('character.page.sheetTitle') }}</h3>
              <span class="detail-sheet-hint">{{ $t('character.page.sheetReadOnly') }}</span>
            </div>
            <div class="detail-sheet-card">
              <SheetBody
                :character="activeCharacter"
                :token="null"
                :game-system-key="activeCharacter.campaign?.gameSystemKey ?? null"
                :campaign-id="null"
                :in-combat="false"
                :target="null"
                :can-edit="false"
                :can-edit-inventory="false"
                :sheet-locked="false"
                :can-give="false"
                scroll-class="detail-sheet-scroll"
              />
            </div>
          </section>

          <div class="detail-lore">
            <!-- Every character here is the user's: they may write about it; private lore stays the world owner's -->
            <LoreSection
              v-if="activeCharacter && activeWorldId"
              :worldId="activeWorldId"
              :isOwner="true"
              :allowPrivate="ownsWorld(activeWorldId)"
              :characterId="activeCharacter.id"
            />
            <div v-else-if="activeCharacter && !activeWorldId" class="no-world-warn">
              <q-icon name="mdi-alert-outline" color="warning" size="20px" />
              {{ $t('character.page.noWorldWarn') }}
            </div>
          </div>
        </div>

      </div>
    </q-dialog>

  </q-page>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { CharacterStore } from 'src/stores/character';
import { WorldStore } from 'src/stores/world';
import type { CharacterDto } from 'src/interfaces/api/world/characterDto';
import LoreSection from 'src/components/worlds/LoreSection.vue';
import SheetBody from 'src/components/game/sheet/SheetBody.vue';
import { mediaUrl } from 'src/utils/mediaUrl';

interface WorldGroup {
  worldId: string;
  worldName: string;
  characters: CharacterDto[];
}

const { t } = useI18n();
const route = useRoute();
const characterStore = CharacterStore();
const worldStore = WorldStore();
const ownsWorld = (worldId: string) => worldStore.ownedWorlds.some((w) => w.id === worldId);
const loading = ref(true);
const detailOpen = ref(false);
const activeCharacter = ref<CharacterDto | null>(null);
const activeWorldId = ref<string | null>(null);


onMounted(async () => {
  await characterStore.fetchAll();
  loading.value = false;
  // ?open=<id> (a hero of the home page): open that character.
  const open = route.query.open;
  const wanted = typeof open === 'string' ? characterStore.ownedCharacters.find((c) => c.id === open) : null;
  if (wanted) openCharacter(wanted, wanted.campaign?.worldId ?? wanted.campaign?.world?.id ?? '');
});

const groups = computed<WorldGroup[]>(() => {
  const map = new Map<string, WorldGroup>();
  for (const char of characterStore.ownedCharacters) {
    // A character whose world is unknown is listed under "No world" (it was silently left out).
    const worldId = char.campaign?.worldId ?? char.campaign?.world?.id ?? '';
    const worldName = worldId ? (char.campaign?.world?.name ?? char.campaign?.name ?? t('character.page.unknownWorld')) : t('character.page.noWorldGroup');
    if (!map.has(worldId)) map.set(worldId, { worldId, worldName, characters: [] });
    map.get(worldId)!.characters.push(char);
  }
  return [...map.values()].sort((a, b) => a.worldName.localeCompare(b.worldName));
});

const totalCount = computed(() =>
  groups.value.reduce((acc, g) => acc + g.characters.length, 0),
);

/** Its campaigns: several for a character shared across the campaigns of its world. */
function campaignNames(character: CharacterDto): string {
  const names = (character.campaigns ?? []).map((c) => c.name);
  return names.length ? names.join(' · ') : (character.campaign?.name ?? '');
}

function openCharacter(character: CharacterDto, worldId: string) {
  activeCharacter.value = character;
  activeWorldId.value = worldId;
  detailOpen.value = true;
}
</script>

<style scoped lang="scss">
.chars-page {
  position: relative;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 28px;
  overflow: hidden;
}

/* ── Orbes ambiants ── */
.page-orb {
  position: fixed;
  border-radius: 50%;
  pointer-events: none;
  z-index: 0;
}

.page-orb--a {
  top: 35%;
  right: -100px;
  width: 450px;
  height: 360px;
  background: radial-gradient(ellipse, rgba(99, 102, 241, 0.07) 0%, transparent 70%);
}

.page-orb--b {
  bottom: 15%;
  left: 3%;
  width: 320px;
  height: 260px;
  background: radial-gradient(ellipse, rgba(167, 139, 250, 0.06) 0%, transparent 70%);
}

/* ── Hero ── */
.hero-section {
  position: relative;
  z-index: 1;
  background: linear-gradient(135deg, #1A1542 0%, #2D1B69 45%, #1E1B4B 100%);
  border-radius: var(--radius-xl);
  padding: 48px 52px 44px;
  overflow: hidden;
}

.hero-orb {
  position: absolute;
  border-radius: 50%;
  pointer-events: none;
}

.hero-orb--1 {
  top: -80px; right: -60px;
  width: 360px; height: 360px;
  background: radial-gradient(ellipse, rgba(167, 139, 250, 0.28) 0%, transparent 70%);
}

.hero-orb--2 {
  bottom: -100px; left: 30%;
  width: 260px; height: 200px;
  background: radial-gradient(ellipse, rgba(99, 102, 241, 0.22) 0%, transparent 70%);
}

.hero-orb--3 {
  top: 10px; left: -40px;
  width: 200px; height: 160px;
  background: radial-gradient(ellipse, rgba(245, 158, 11, 0.06) 0%, transparent 70%);
}

.hero-content {
  position: relative;
  z-index: 1;
  max-width: 560px;
}

.hero-eyebrow {
  font-family: 'Inter', sans-serif;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #A5B4FC;
  margin: 0 0 12px;
}

.hero-title {
  font-family: 'Gloock', serif;
  font-size: clamp(2rem, 3.5vw, 3rem);
  font-weight: 400;
  color: #EEF2FF;
  margin: 0 0 10px;
  line-height: 1.1;
  letter-spacing: -0.01em;
}

.hero-subtitle {
  font-family: 'Inter', sans-serif;
  font-size: 15px;
  color: #C7D2FE;
  margin: 0 0 32px;
  line-height: 1.5;
}

.hero-stats {
  display: flex;
  align-items: center;
  gap: 24px;
}

.hero-stat {
  display: flex;
  align-items: baseline;
  gap: 7px;
}

.hero-stat-value {
  font-family: 'Inter', sans-serif;
  font-size: 24px;
  font-weight: 700;
  color: #EEF2FF;
  line-height: 1;
}

.hero-stat-label {
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  color: #A5B4FC;
}

.hero-stat-sep {
  width: 1px;
  height: 20px;
  background: rgba(165, 180, 252, 0.16);
  flex-shrink: 0;
}

/* ── Content area ── */
.content-area {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: 40px;
  background: rgba(255, 255, 255, 0.55);
  border: 1px solid rgba(255, 255, 255, 0.70);
  box-shadow: 0 2px 12px rgba(99, 102, 241, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.80);
  border-radius: var(--radius-xl);
  padding: 28px 32px 32px;

  &--center {
    align-items: center;
    justify-content: center;
    padding: 60px;
  }
}

/* ── World group ── */
.world-group {
  display: flex;
  flex-direction: column;
}

.world-header {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 20px;
}

.world-header-line {
  flex: 1;
  height: 1px;
  background: var(--color-border);
}

.world-header-label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-family: 'Inter', sans-serif;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--color-primary);
  opacity: 0.75;
  white-space: nowrap;
  flex-shrink: 0;
}

/* ── Chars grid ── */
.chars-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
  gap: 14px;
}

/* ── Char card ── */
.char-card {
  background: var(--color-bg-card);
  border: 1px solid rgba(255, 255, 255, 0.60);
  box-shadow:
    0 2px 8px rgba(99, 102, 241, 0.06),
    0 0 0 1px rgba(99, 102, 241, 0.08),
    inset 0 1px 0 rgba(255, 255, 255, 0.80);
  border-radius: var(--radius-md);
  overflow: hidden;
  cursor: pointer;
  transition: all 200ms cubic-bezier(0.25, 0.8, 0.5, 1);

  &:hover {
    border-color: var(--color-border-hover);
    transform: translateY(-3px);
    box-shadow:
      0 8px 24px rgba(99, 102, 241, 0.12),
      0 0 0 1px rgba(99, 102, 241, 0.16),
      inset 0 1px 0 rgba(255, 255, 255, 0.90);

    .portrait-img { transform: scale(1.04); }
  }
}

.char-portrait {
  position: relative;
  height: 180px;
  overflow: hidden;
}

.portrait-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 300ms ease;
}

.portrait-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #2D1B69 0%, #1E1B4B 100%);
}

.placeholder-icon {
  color: rgba(165, 180, 252, 0.40);
}

.portrait-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(to bottom, transparent 40%, rgba(0, 0, 0, 0.16) 100%);
}

.lore-badge {
  position: absolute;
  top: 8px;
  right: 8px;
  display: flex;
  align-items: center;
  gap: 4px;
  font-family: 'Inter', sans-serif;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  background: rgba(255, 255, 255, 0.90);
  border: 1px solid rgba(255, 255, 255, 0.60);
  border-radius: 99px;
  padding: 2px 8px 2px 6px;
  color: #6366F1;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.10);
}

.char-body {
  padding: 10px 12px 12px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.char-name {
  font-family: 'Gloock', serif;
  font-size: 14px;
  font-weight: 400;
  color: var(--color-text-primary);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.char-type {
  font-family: 'Inter', sans-serif;
  font-size: 10px;
  font-weight: 600;
  color: var(--color-primary);
  text-transform: uppercase;
  letter-spacing: 0.06em;
  opacity: 0.80;
}

.char-campaign {
  font-family: 'Inter', sans-serif;
  font-size: 11px;
  color: var(--color-text-muted);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* ── Empty state ── */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 48px 24px;
  border: 1.5px dashed var(--color-border-strong);
  border-radius: var(--radius-md);
  text-align: center;
  background: var(--color-bg-subtle);
}

.empty-icon { color: var(--color-primary); opacity: 0.40; }
.empty-text { color: var(--color-text-muted); font-size: 14px; margin: 0; font-family: 'Inter', sans-serif; }
.empty-sub { color: var(--color-text-muted); font-size: 12px; margin: 0; font-family: 'Inter', sans-serif; opacity: 0.70; }

/* ── Detail dialog ── */
.detail-root {
  display: flex;
  flex-direction: column;
  height: 100dvh;
  background: #0F0E1A;
  color: #EEF2FF;
}

.detail-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 24px;
  background: rgba(15, 14, 26, 0.95);
  border-bottom: 1px solid rgba(167, 139, 250, 0.12);
  flex-shrink: 0;
  backdrop-filter: blur(8px);
}

.topbar-back {
  display: flex;
  align-items: center;
  gap: 6px;
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  font-weight: 500;
  color: #A5B4FC;
  background: none;
  border: none;
  cursor: pointer;
  transition: color 150ms ease;
  width: 80px;

  &:hover { color: #A5B4FC; }
}

.topbar-title {
  font-family: 'Gloock', serif;
  font-size: 1rem;
  color: #EEF2FF;
  text-align: center;
  flex: 1;
}

.detail-scroll {
  flex: 1;
  overflow-y: auto;

  &::-webkit-scrollbar { width: 5px; }
  &::-webkit-scrollbar-track { background: rgba(15, 14, 26, 0.60); }
  &::-webkit-scrollbar-thumb { background: rgba(99, 102, 241, 0.25); border-radius: 3px; }
}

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
  filter: blur(3px) brightness(0.35);
  transform: scale(1.05);
}

.hero-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(to bottom, rgba(15, 14, 26, 0.10) 0%, #0F0E1A 100%);
}

.char-hero-content {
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
  border: 2px solid rgba(99, 102, 241, 0.50);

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
  gap: 3px;
}

.hero-name {
  font-family: 'Gloock', serif;
  font-size: 2rem;
  font-weight: 400;
  color: #EEF2FF;
  margin: 0;
  line-height: 1.1;
}

.hero-type {
  font-family: 'Inter', sans-serif;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: #818CF8;
}

.hero-campaign {
  font-family: 'Inter', sans-serif;
  font-size: 12px;
  color: rgba(165, 180, 252, 0.50);
  margin-top: 2px;
}

.detail-sheet {
  padding: 32px 48px 0;
  max-width: 1100px;
  margin: 0 auto;

  @media (max-width: 768px) {
    padding: 24px 16px 0;
  }
}
.detail-sheet-head {
  display: flex;
  align-items: baseline;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}
.detail-sheet-title {
  margin: 0;
  font-family: 'Gloock', serif;
  font-size: 1.4rem;
  font-weight: 400;
  color: #EEF2FF;
}
.detail-sheet-hint {
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  color: #A5B4FC;
}
.detail-sheet-card {
  border-radius: 14px;
  border: 1px solid rgba(167, 139, 250, 0.18);
  background: rgba(15, 12, 40, 0.65);
  overflow: hidden;
}
.detail-sheet :deep(.detail-sheet-scroll) {
  height: min(560px, 70vh);
}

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
  color: #C7D2FE;
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  padding: 20px 0;
}

/* ── Responsive ── */

@media (max-width: 1023px) {
  .chars-page {
    padding: 16px;
    gap: 20px;
  }

  .hero-section {
    padding: 32px 28px 28px;
    border-radius: var(--radius-lg);
  }

  .content-area {
    padding: 20px 20px 24px;
    gap: 28px;
    border-radius: var(--radius-lg);
  }

  .chars-grid {
    grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
    gap: 12px;
  }
}

@media (max-width: 599px) {
  .chars-page {
    padding: 12px;
    gap: 14px;
  }

  .hero-section {
    padding: 24px 20px 22px;
    border-radius: var(--radius-md);
  }

  .hero-title {
    font-size: 1.75rem;
    margin-bottom: 8px;
  }

  .hero-subtitle {
    font-size: 13px;
    margin-bottom: 20px;
  }

  .hero-stats {
    gap: 16px;
  }

  .hero-stat-value {
    font-size: 18px;
  }

  .hero-stat-label {
    font-size: 11px;
  }

  .content-area {
    padding: 16px 14px 18px;
    gap: 24px;
    border-radius: var(--radius-md);
    background: transparent;
    border: none;
    box-shadow: none;
  }

  /* 2 colonnes sur mobile — portraits lisibles */
  .chars-grid {
    grid-template-columns: repeat(2, 1fr);
    gap: 10px;
  }

  .char-portrait {
    height: 140px;
  }

  .empty-state {
    padding: 28px 16px;
  }

  /* ── Detail dialog hero ── */
  .char-hero {
    height: 220px;
  }

  .char-hero-content {
    padding: 0 20px 20px;
    gap: 16px;
  }

  .hero-portrait {
    width: 72px;
    height: 72px;
  }

  .hero-name {
    font-size: 1.4rem;
  }

  .detail-topbar {
    padding: 8px 16px;
  }

  .topbar-back {
    min-height: 44px;
  }
}

/* The lore section is drawn for a light page: readable on the dark detail view */
.detail-lore :deep(.section-title),
.detail-lore :deep(.empty-title) {
  color: #EEF2FF;
}

.detail-lore :deep(.section-sub),
.detail-lore :deep(.empty-sub) {
  color: #C7D2FE;
}

.topbar-play {
  font-size: 13px;
}

.char-card:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}
</style>
