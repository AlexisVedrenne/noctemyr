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
        <p class="hero-eyebrow">Aventures & récits</p>
        <h1 class="hero-title">Mes Campagnes</h1>
        <p class="hero-subtitle">Reprenez vos aventures ou rejoignez celles des autres.</p>

        <div class="hero-actions">
          <q-btn unelevated rounded no-caps icon="mdi-plus" label="Créer une campagne"
            class="btn-hero-primary" @click="openFormCampaign" />
        </div>

        <div class="hero-stats">
          <div class="hero-stat">
            <span class="hero-stat-value">{{ ownedCampaigns.length }}</span>
            <span class="hero-stat-label">création{{ ownedCampaigns.length !== 1 ? 's' : '' }}</span>
          </div>
          <div class="hero-stat-sep" />
          <div class="hero-stat">
            <span class="hero-stat-value">{{ sharedCampaigns.length }}</span>
            <span class="hero-stat-label">participation{{ sharedCampaigns.length !== 1 ? 's' : '' }}</span>
          </div>
        </div>
      </div>
    </section>

    <!-- Empty state global -->
    <div v-if="!ownedCampaigns.length && !sharedCampaigns.length" class="content-area">
      <div class="empty-state">
        <q-icon name="mdi-map-off" size="3rem" class="empty-icon q-mb-md" />
        <p class="empty-text q-mb-md">Aucune campagne pour le moment.</p>
        <q-btn unelevated color="primary" label="Créer votre première campagne" no-caps
          icon="mdi-plus" rounded @click="openFormCampaign" />
      </div>
    </div>

    <!-- Content -->
    <div v-else class="content-area">

      <!-- Vos créations -->
      <section v-if="ownedCampaigns.length" class="content-section">
        <div class="section-header">
          <div class="section-header-left">
            <q-icon name="mdi-sword-cross" size="20px" class="section-icon" />
            <h2 class="section-title">Vos créations</h2>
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
            <h2 class="section-title">Campagnes où vous participez</h2>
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
import CardCampaign from 'src/components/campaign/CardCampaign.vue';
import CampaignForm from 'src/components/form/campaign/CampaignForm.vue';
import { CampaignStore } from 'src/stores/campaign';
import dialog from 'src/plugin/dialog';

const campaignStore = CampaignStore();

const ownedCampaigns = computed(() => campaignStore.getOwnedCampaigns);
const sharedCampaigns = computed(() => campaignStore.getSharedCampaigns);

function openFormCampaign() {
  dialog.showDialogComponent(CampaignForm, async () => {
    await campaignStore.fetchAll();
  });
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
  color: rgba(165, 180, 252, 0.55);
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
  color: rgba(165, 180, 252, 0.60);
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
  color: rgba(165, 180, 252, 0.55);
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
</style>
