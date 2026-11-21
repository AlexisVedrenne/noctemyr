<template>
  <q-page class="campaigns-page">

    <!-- Ambient orbs -->
    <div class="page-orb page-orb--a" />
    <div class="page-orb page-orb--b" />

    <!-- Hero -->
    <section class="hero-section">
      <div class="hero-orb hero-orb--1" />
      <div class="hero-orb hero-orb--2" />
      <div class="hero-orb hero-orb--3" />

      <div class="hero-content">
        <p class="hero-eyebrow">{{ $t('campaign.page.eyebrow') }}</p>
        <h1 class="hero-title">{{ $t('campaign.page.title') }}</h1>
        <p class="hero-subtitle">{{ $t('campaign.page.subtitle') }}</p>
        <div class="hero-actions">
          <q-btn unelevated rounded no-caps icon="mdi-plus" :label="$t('campaign.page.createBtn')"
            class="btn-hero-primary" @click="createCampaign" />
        </div>
        <div class="hero-stats">
          <div class="hero-stat">
            <span class="hero-stat-value">{{ ownedCampaigns.length }}</span>
            <span class="hero-stat-label">{{ $t('campaign.page.statOwned', ownedCampaigns.length) }}</span>
          </div>
          <div class="hero-stat-sep" />
          <div class="hero-stat">
            <span class="hero-stat-value">{{ sharedCampaigns.length }}</span>
            <span class="hero-stat-label">{{ $t('campaign.page.statShared', sharedCampaigns.length) }}</span>
          </div>
        </div>
      </div>
    </section>

    <!-- Empty state global -->
    <div v-if="!ownedCampaigns.length && !sharedCampaigns.length" class="content-area">
      <div class="empty-state">
        <q-icon name="mdi-map-off" size="3rem" class="empty-icon q-mb-md" />
        <p class="empty-text">{{ $t('campaign.page.emptyText') }}</p>
        <p class="empty-text q-mb-md">{{ hasWorld ? $t('campaign.page.emptyHint') : $t('campaign.page.noWorldHint') }}</p>
        <q-btn unelevated rounded no-caps color="primary" icon="mdi-plus" :label="$t('campaign.page.createBtn')" @click="createCampaign" />
        <p class="empty-hint q-mt-md">
          <q-icon name="mdi-link-variant" size="16px" />
          {{ $t('home.joinHint') }}
        </p>
      </div>
    </div>

    <!-- Content -->
    <div v-else class="content-area">

      <!-- Vos créations -->
      <section v-if="ownedCampaigns.length" class="content-section">
        <div class="section-header">
          <div class="section-header-left">
            <q-icon name="mdi-sword-cross" size="20px" class="section-icon" />
            <h2 class="section-title">{{ $t('campaign.page.sectionOwned') }}</h2>
          </div>
        </div>
        <div class="card-grid">
          <CardCampaign
            v-for="campaign in ownedCampaigns"
            :key="campaign.id ?? ''"
            :campaign="campaign"
            :isOwner="true"
            @refresh="campaignStore.fetchAll()"
          />
        </div>
      </section>

      <!-- Participations -->
      <section v-if="sharedCampaigns.length" class="content-section">
        <div class="section-header">
          <div class="section-header-left">
            <q-icon name="mdi-account-arrow-right-outline" size="20px" class="section-icon" />
            <h2 class="section-title">{{ $t('campaign.page.sectionShared') }}</h2>
          </div>
        </div>
        <div class="card-grid">
          <CardCampaign
            v-for="campaign in sharedCampaigns"
            :key="campaign.id ?? ''"
            :campaign="campaign"
            @refresh="campaignStore.fetchAll()"
          />
        </div>
      </section>

    </div>

  </q-page>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import CardCampaign from 'src/components/campaign/CardCampaign.vue';
import CampaignForm from 'src/components/form/campaign/CampaignForm.vue';
import { CampaignStore } from 'src/stores/campaign';
import { WorldStore } from 'src/stores/world';
import dialog from 'src/plugin/dialog';
import notify from 'src/plugin/notify';
import { t } from 'src/plugin/i18n';
import type { CampaignDto } from 'src/interfaces/api/world/campaignDto';
const campaignStore = CampaignStore();
const worldStore = WorldStore();
const router = useRouter();

// Running first, then paused, in preparation, ended; most recently updated first within a status.
const STATUS_ORDER: Record<string, number> = { Active: 0, Paused: 1, Preparation: 2, Ended: 3 };
const sortCampaigns = (list: CampaignDto[]) => [...list].sort((a, b) =>
  (STATUS_ORDER[a.status ?? ''] ?? 9) - (STATUS_ORDER[b.status ?? ''] ?? 9)
  || (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''));
const ownedCampaigns = computed(() => sortCampaigns(campaignStore.getOwnedCampaigns));
const sharedCampaigns = computed(() => sortCampaigns(campaignStore.getSharedCampaigns));
const hasWorld = computed(() => worldStore.ownedWorlds.length > 0);

/** A campaign lives in a world: the form asks which one; without any world, go create one first. */
function createCampaign() {
  if (!hasWorld.value) {
    notify.warningNotify(t('campaign.page.noWorldHint'));
    void router.push({ name: 'world' });
    return;
  }
  dialog.showDialogComponent(CampaignForm, () => campaignStore.fetchAll());
}

</script>

<style scoped>
.campaigns-page {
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
  border: 1.5px dashed rgba(99, 102, 241, 0.25);
  border-radius: var(--radius-md);
  text-align: center;
  background: rgba(99, 102, 241, 0.05);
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
  .campaigns-page {
    padding: 16px;
    gap: 20px;
  }

  .hero-section {
    padding: 32px 28px 28px;
    border-radius: var(--radius-lg);
  }

  .content-area {
    padding: 20px 20px 24px;
    border-radius: var(--radius-lg);
  }

  .card-grid {
    gap: 12px;
  }
}

@media (max-width: 599px) {
  .campaigns-page {
    padding: 12px;
    gap: 16px;
  }

  .hero-section {
    padding: 24px 20px 20px;
    border-radius: var(--radius-md);
  }

  .hero-subtitle {
    font-size: 13px;
    margin-bottom: 0;
  }

  .content-area {
    padding: 16px 16px 20px;
    border-radius: var(--radius-md);
  }

  .card-grid {
    grid-template-columns: 1fr;
    gap: 10px;
  }
}

.hero-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 28px;
}

.btn-hero-primary {
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%) !important;
  color: #fff !important;
  font-size: 14px !important;
  font-weight: 600 !important;
  padding: 10px 22px !important;
  box-shadow: 0 4px 20px rgba(99, 102, 241, 0.45) !important;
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
</style>
