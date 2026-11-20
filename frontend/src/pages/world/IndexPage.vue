<template>
  <q-page class="worlds-page">

    <!-- Ambient orbs -->
    <div class="page-orb page-orb--a" />
    <div class="page-orb page-orb--b" />

    <!-- Hero -->
    <section class="hero-section">
      <div class="hero-orb hero-orb--1" />
      <div class="hero-orb hero-orb--2" />
      <div class="hero-orb hero-orb--3" />

      <div class="hero-content">
        <p class="hero-eyebrow">{{ $t('world.page.eyebrow') }}</p>
        <h1 class="hero-title">{{ $t('world.page.title') }}</h1>
        <p class="hero-subtitle">{{ $t('world.page.subtitle') }}</p>

        <div class="hero-actions">
          <q-btn unelevated rounded no-caps icon="mdi-plus" :label="$t('world.page.createBtn')"
            class="btn-hero-primary" @click="openFormWorld" />
        </div>

        <div class="hero-stats">
          <div class="hero-stat">
            <span class="hero-stat-value">{{ ownedWorlds.length }}</span>
            <span class="hero-stat-label">{{ $t('world.page.statOwned', ownedWorlds.length) }}</span>
          </div>
          <div class="hero-stat-sep" />
          <div class="hero-stat">
            <span class="hero-stat-value">{{ sharedWorlds.length }}</span>
            <span class="hero-stat-label">{{ $t('world.page.statShared', sharedWorlds.length) }}</span>
          </div>
        </div>
      </div>
    </section>

    <!-- Empty state global -->
    <div v-if="!ownedWorlds.length && !sharedWorlds.length" class="content-area">
      <div class="empty-state">
        <q-icon name="mdi-earth-off" size="3rem" class="empty-icon q-mb-md" />
        <p class="empty-text q-mb-md">{{ $t('home.emptyWorlds') }}</p>
        <q-btn unelevated color="primary" :label="$t('world.page.createFirstBtn')" no-caps
          icon="mdi-plus" rounded @click="openFormWorld" />
        <p class="empty-hint q-mt-md">
          <q-icon name="mdi-link-variant" size="16px" />
          {{ $t('home.joinHint') }}
        </p>
      </div>
    </div>

    <!-- Content -->
    <div v-else class="content-area">

      <!-- Vos créations -->
      <section v-if="ownedWorlds.length" class="content-section">
        <div class="section-header">
          <div class="section-header-left">
            <q-icon name="mdi-crown-outline" size="20px" class="section-icon" />
            <h2 class="section-title">{{ $t('world.page.sectionOwned') }}</h2>
          </div>
        </div>
        <div class="card-grid">
          <WorldCard
            v-for="world in ownedWorlds"
            :key="world.id ?? ''"
            :world="world"
            type="owned"
          />
        </div>
      </section>

      <!-- Univers partagés -->
      <section v-if="sharedWorlds.length" class="content-section">
        <div class="section-header">
          <div class="section-header-left">
            <q-icon name="mdi-account-arrow-right-outline" size="20px" class="section-icon" />
            <h2 class="section-title">{{ $t('world.page.sectionShared') }}</h2>
            <span class="section-hint">{{ $t('world.page.sharedHint') }}</span>
          </div>
        </div>
        <div class="card-grid">
          <WorldCard
            v-for="world in sharedWorlds"
            :key="world.id ?? ''"
            :world="world"
            type="shared"
          />
        </div>
      </section>

    </div>

  </q-page>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import WorldCard from 'src/components/worlds/WorldCard.vue';
import WorldForm from 'src/components/form/world/WorldForm.vue';
import { WorldStore } from 'src/stores/world';
import dialog from 'src/plugin/dialog';

const worldStore = WorldStore();

/** Most recently updated first. */
const byUpdated = <T extends { updatedAt?: string | null | undefined }>(items: T[]) =>
  [...items].sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''));
const ownedWorlds = computed(() => byUpdated(worldStore.getOwnedWorlds));
const sharedWorlds = computed(() => byUpdated(worldStore.getSharedWorlds));

function openFormWorld() {
  dialog.showDialogComponent(WorldForm, async () => {
    await worldStore.fetchAll();
  });
}
</script>

<style scoped>
.worlds-page {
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
  top: -80px;
  right: -60px;
  width: 360px;
  height: 360px;
  background: radial-gradient(ellipse, rgba(167, 139, 250, 0.28) 0%, transparent 70%);
}

.hero-orb--2 {
  bottom: -100px;
  left: 30%;
  width: 260px;
  height: 200px;
  background: radial-gradient(ellipse, rgba(99, 102, 241, 0.22) 0%, transparent 70%);
}

.hero-orb--3 {
  top: 10px;
  left: -40px;
  width: 200px;
  height: 160px;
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

.hero-actions {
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
  padding: 48px 24px;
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
}

/* ── Responsive ── */

@media (max-width: 1023px) {
  .worlds-page {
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
  .worlds-page {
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
    margin-bottom: 24px;
  }

  .btn-hero-primary {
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
.empty-hint {
  display: flex;
  align-items: center;
  justify-content: center;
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
</style>
