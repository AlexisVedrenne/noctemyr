<template>
  <q-page class="home-page">

    <!-- Ambient background decoration -->
    <div class="page-orb page-orb--a" />
    <div class="page-orb page-orb--b" />

    <!-- Hero -->
    <section class="hero-section">
      <div class="hero-orb hero-orb--1" />
      <div class="hero-orb hero-orb--2" />
      <div class="hero-orb hero-orb--3" />

      <div class="hero-content">
        <p class="hero-eyebrow">{{ $t('home.eyebrow') }}</p>
        <h1 class="hero-title">{{ $t('home.greeting', { name: userName }) }}</h1>
        <p class="hero-subtitle">{{ $t('home.subtitle') }}</p>

        <div class="hero-actions">
          <q-btn
            v-if="lastCampaign"
            unelevated rounded no-caps
            icon="mdi-play"
            :label="$t('home.resume', { name: lastCampaign.name })"
            class="btn-hero-primary"
            :to="{ name: 'gameCampaign', params: { id: lastCampaign.id } }"
            @click="play('dice')"
          />
          <q-btn
            rounded no-caps
            icon="mdi-earth-plus"
            :label="$t('home.createWorld')"
            :class="lastCampaign ? 'btn-hero-secondary' : 'btn-hero-primary'"
            :unelevated="!lastCampaign"
            :to="{ name: 'world' }"
          />
        </div>

        <nav class="hero-stats">
          <router-link :to="{ name: 'campaign' }" class="hero-stat">
            <span class="hero-stat-value">{{ totalCampaigns }}</span>
            <span class="hero-stat-label">{{ $t('home.statCampaigns', totalCampaigns) }}</span>
          </router-link>
          <div class="hero-stat-sep" />
          <router-link :to="{ name: 'world' }" class="hero-stat">
            <span class="hero-stat-value">{{ totalWorlds }}</span>
            <span class="hero-stat-label">{{ $t('home.statWorlds', totalWorlds) }}</span>
          </router-link>
          <div class="hero-stat-sep" />
          <router-link :to="{ name: 'character' }" class="hero-stat">
            <span class="hero-stat-value">{{ totalCharacters }}</span>
            <span class="hero-stat-label">{{ $t('home.statCharacters', totalCharacters) }}</span>
          </router-link>
        </nav>
      </div>
    </section>

    <!-- Content -->
    <div class="content-area">

      <!-- Campagnes -->
      <section class="content-section">
        <div class="section-header">
          <div class="section-header-left">
            <q-icon name="mdi-map" size="20px" class="section-icon" />
            <h2 class="section-title">{{ $t('home.yourCampaigns') }}</h2>
            <span v-if="campaigns.length > 1" class="section-hint">{{ $t('home.lastUpdatedFirst') }}</span>
          </div>
          <q-btn v-if="campaigns.length" flat dense :label="$t('common.viewAll')" color="primary" no-caps icon-right="mdi-chevron-right"
            :to="{ name: 'campaign' }" />
        </div>

        <!-- Empty: a campaign lives in a world, and joining goes through the GM's link -->
        <div v-if="campaigns.length === 0" class="empty-state">
          <q-icon name="mdi-map-plus" size="3rem" class="empty-icon q-mb-md" />
          <p class="empty-text">{{ $t('home.emptyCampaigns') }}</p>
          <p class="empty-text q-mb-md">
            {{ firstOwnedWorld ? $t('home.emptyCampaignsWithWorld') : $t('home.emptyCampaignsNoWorld') }}
          </p>
          <q-btn
            v-if="firstOwnedWorld"
            unelevated color="primary" no-caps icon="mdi-plus" rounded
            :label="$t('home.createCampaign')"
            :to="{ name: 'worldDetail', params: { id: firstOwnedWorld.id }, query: { tab: 'campaigns' } }"
          />
          <q-btn
            v-else
            unelevated color="primary" no-caps icon="mdi-earth-plus" rounded
            :label="$t('home.createWorld')"
            :to="{ name: 'world' }"
          />
          <p class="empty-hint q-mt-md">
            <q-icon name="mdi-link-variant" size="16px" />
            {{ $t('home.joinHint') }}
          </p>
        </div>

        <div v-else class="card-grid">
          <card-campaign
            v-for="campaign in recentCampaigns"
            :key="campaign.id ?? ''"
            :campaign="campaign"
          />
        </div>
      </section>

      <!-- Univers -->
      <section class="content-section">
        <div class="section-header">
          <div class="section-header-left">
            <q-icon name="mdi-earth" size="20px" class="section-icon" />
            <h2 class="section-title">{{ $t('home.yourWorlds') }}</h2>
            <span v-if="worlds.length > 1" class="section-hint">{{ $t('home.lastUpdatedFirst') }}</span>
          </div>
          <q-btn v-if="worlds.length" flat dense :label="$t('common.viewAll')" color="primary" no-caps icon-right="mdi-chevron-right"
            :to="{ name: 'world' }" />
        </div>

        <div v-if="worlds.length === 0" class="empty-state">
          <q-icon name="mdi-earth-plus" size="3rem" class="empty-icon q-mb-md" />
          <p class="empty-text q-mb-md">{{ $t('home.emptyWorlds') }}</p>
          <q-btn unelevated color="primary" no-caps icon="mdi-earth-plus" rounded
            :label="$t('home.createWorld')" :to="{ name: 'world' }" />
        </div>

        <div v-else class="card-grid">
          <WorldCard
            v-for="w in recentWorlds"
            :key="w.world.id ?? ''"
            :world="w.world"
            :type="w.type"
          />
        </div>
      </section>

    </div>

  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { CampaignStore } from 'src/stores/campaign';
import { WorldStore } from 'src/stores/world';
import { CharacterStore } from 'src/stores/character';
import session from 'src/plugin/localStorage';
import CardCampaign from 'src/components/campaign/CardCampaign.vue';
import WorldCard from 'src/components/worlds/WorldCard.vue';
import { useAmbianceSound } from 'src/ambiances/useAmbianceSound';
import { ambianceOf } from 'src/ambiances/catalog';

const { t } = useI18n();
const campaignStore = CampaignStore();
const worldStore = WorldStore();
const characterStore = CharacterStore();

// The characters are not loaded at boot (worlds and campaigns are): fetch them for the counter.
onMounted(() => { void characterStore.fetchAll(); });

const userName = computed(() => session.getUser()?.pseudo ?? t('home.defaultName'));

/** Most recently updated first (no "last played" date exists). */
function byUpdated<T extends { updatedAt?: string | null | undefined }>(items: T[]): T[] {
  return [...items].sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''));
}

const campaigns = computed(() => byUpdated([...campaignStore.ownedCampaigns, ...campaignStore.sharedCampaigns]));
const worlds = computed(() => byUpdated([
  ...worldStore.ownedWorlds.map((world) => ({ world, type: 'owned' as const, updatedAt: world.updatedAt })),
  ...worldStore.sharedWorlds.map((world) => ({ world, type: 'shared' as const, updatedAt: world.updatedAt })),
]));

const totalCampaigns = computed(() => campaigns.value.length);
const totalWorlds = computed(() => worlds.value.length);
const totalCharacters = computed(() => characterStore.ownedCharacters.length);

const recentCampaigns = computed(() => campaigns.value.slice(0, 3));
const recentWorlds = computed(() => worlds.value.slice(0, 3));

/** Hero shortcut: the campaign touched last. */
const lastCampaign = computed(() => {
  const c = campaigns.value[0];
  return c?.id ? { id: c.id, name: c.name ?? '', gameSystemKey: c.gameSystemKey ?? null, ambianceKey: c.ambianceKey ?? null } : null;
});

// The home page plays the ambiance of the last table (its own, otherwise its game
// system's), and stops it when left.
const { setAmbiance, play } = useAmbianceSound();
watch(() => [lastCampaign.value?.ambianceKey, lastCampaign.value?.gameSystemKey], () => {
  setAmbiance(lastCampaign.value ? ambianceOf(lastCampaign.value) : null);
}, { immediate: true });
onBeforeUnmount(() => setAmbiance(null));
const firstOwnedWorld = computed(() => {
  const w = worldStore.ownedWorlds[0];
  return w?.id ? { id: w.id } : null;
});
</script>

<style scoped>
.home-page {
  position: relative;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 28px;
  overflow: hidden;
}

/* ── Orbes ambiants de la page ── */
.page-orb {
  position: fixed;
  border-radius: 50%;
  pointer-events: none;
  z-index: 0;
}

.page-orb--a {
  top: 40%;
  right: -120px;
  width: 500px;
  height: 400px;
  background: radial-gradient(ellipse, rgba(99, 102, 241, 0.07) 0%, transparent 70%);
}

.page-orb--b {
  bottom: 10%;
  left: 5%;
  width: 350px;
  height: 280px;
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
  top: -80px;
  right: -60px;
  width: 360px;
  height: 360px;
  background: radial-gradient(ellipse, rgba(167, 139, 250, 0.28) 0%, transparent 70%);
}

.hero-orb--2 {
  bottom: -100px;
  left: 25%;
  width: 280px;
  height: 220px;
  background: radial-gradient(ellipse, rgba(99, 102, 241, 0.22) 0%, transparent 70%);
}

.hero-orb--3 {
  top: 10px;
  left: -40px;
  width: 200px;
  height: 180px;
  background: radial-gradient(ellipse, rgba(245, 158, 11, 0.07) 0%, transparent 70%);
}

.hero-content {
  position: relative;
  z-index: 1;
  max-width: 600px;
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

.hero-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 36px;
}

.btn-hero-primary {
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%) !important;
  color: #fff !important;
  font-size: 14px !important;
  font-weight: 600 !important;
  padding: 10px 22px !important;
  box-shadow: 0 4px 20px rgba(99, 102, 241, 0.45) !important;
  transition: all 180ms ease !important;
}

.btn-hero-primary:hover {
  box-shadow: 0 6px 28px rgba(99, 102, 241, 0.60) !important;
  transform: translateY(-2px);
}

.btn-hero-secondary {
  border: 1px solid rgba(167, 139, 250, 0.45) !important;
  color: #DDD6FE !important;
  font-size: 14px !important;
  background: transparent !important;
  transition: all 150ms ease !important;
}

.btn-hero-secondary:hover {
  background: rgba(99, 102, 241, 0.14) !important;
  border-color: rgba(167, 139, 250, 0.55) !important;
  color: #C4B5FD !important;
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
  cursor: pointer;
  text-decoration: none;
  border-radius: 6px;
  transition: opacity 150ms;
}

.hero-stat:hover { opacity: 0.8; }
.hero-stat:hover .hero-stat-label { text-decoration: underline; }
.hero-stat:focus-visible { outline: 2px solid #A5B4FC; outline-offset: 4px; }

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
  gap: 36px;
  background: rgba(255, 255, 255, 0.55);
  border: 1px solid rgba(255, 255, 255, 0.70);
  box-shadow:
    0 2px 12px rgba(99, 102, 241, 0.05),
    inset 0 1px 0 rgba(255, 255, 255, 0.80);
  border-radius: var(--radius-xl);
  padding: 28px 32px 32px;
}

/* ── Sections ── */
.content-section {
  display: flex;
  flex-direction: column;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.section-header-left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.section-icon {
  color: var(--color-primary);
  opacity: 0.75;
}

.section-title {
  font-family: 'Gloock', serif;
  font-size: 19px;
  font-weight: 400;
  color: var(--color-text-primary);
  margin: 0;
  letter-spacing: 0.01em;
}

.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 14px;
}

/* ── Empty state ── */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 40px 24px;
  border: 1.5px dashed var(--color-border-strong);
  border-radius: var(--radius-md);
  text-align: center;
  background: var(--color-bg-subtle);
}

.empty-icon {
  color: var(--color-primary);
  opacity: 0.40;
}

.empty-text {
  color: var(--color-text-muted);
  font-size: 14px;
  margin: 0;
  max-width: 460px;
}

.empty-hint {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--color-text-muted);
  font-size: 13px;
  margin-bottom: 0;
}

.section-hint {
  font-size: 12px;
  color: var(--color-text-muted);
  margin-left: 4px;
}

/* ── Responsive ── */

@media (max-width: 1023px) {
  .home-page {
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

  .card-grid {
    grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
    gap: 12px;
  }
}

@media (max-width: 599px) {
  .home-page {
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

  .hero-actions {
    flex-direction: column;
    gap: 8px;
    margin-bottom: 24px;
  }

  .btn-hero-primary,
  .btn-hero-secondary {
    width: 100%;
    justify-content: center;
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

  .card-grid {
    grid-template-columns: 1fr;
    gap: 10px;
  }

  .section-title {
    font-size: 16px;
  }

  .empty-state {
    padding: 28px 16px;
  }
}
</style>
