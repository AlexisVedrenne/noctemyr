<template>
  <q-page class="home-page q-pa-lg">
    <div class="energy-halo" />

    <!-- Greeting -->
    <header class="home-header q-mb-xl">
      <h4 class="text-gradient q-mb-xs">Bonjour, {{ userName }}</h4>
      <p class="home-subtitle">Reprenez là où vous vous êtes arrêté.</p>
    </header>

    <!-- Stats rapides -->
    <section class="stats-row q-mb-xl">
      <div class="stat-card" @click="router.push({ name: 'campaign' })">
        <q-icon name="mdi-map" size="28px" class="stat-icon" />
        <div class="stat-value">{{ totalCampaigns }}</div>
        <div class="stat-label">Campagnes</div>
      </div>
      <div class="stat-card" @click="router.push({ name: 'world' })">
        <q-icon name="mdi-earth" size="28px" class="stat-icon" />
        <div class="stat-value">{{ totalWorlds }}</div>
        <div class="stat-label">Univers</div>
      </div>
      <div class="stat-card" @click="router.push({ name: 'character' })">
        <q-icon name="mdi-account-group" size="28px" class="stat-icon" />
        <div class="stat-value">{{ totalCharacters }}</div>
        <div class="stat-label">Personnages</div>
      </div>
    </section>

    <!-- Campagnes récentes -->
    <section class="q-mb-xl">
      <div class="row justify-between items-center q-mb-md">
        <h6 class="section-title">Campagnes récentes</h6>
        <q-btn
          flat
          dense
          label="Voir tout"
          color="primary"
          no-caps
          icon-right="mdi-chevron-right"
          @click="router.push({ name: 'campaign' })"
        />
      </div>

      <!-- État vide -->
      <div v-if="recentCampaigns.length === 0" class="empty-state">
        <q-icon name="mdi-map-plus" size="3rem" class="empty-icon q-mb-md" />
        <p class="text-secondary q-mb-md">Aucune campagne pour le moment.</p>
        <q-btn
          unelevated
          color="primary"
          label="Créer une campagne"
          no-caps
          icon="mdi-plus"
          @click="router.push({ name: 'campaign' })"
        />
      </div>

      <!-- Grille campagnes récentes -->
      <div v-else class="recent-grid">
        <div
          v-for="campaign in recentCampaigns"
          :key="campaign.id ?? ''"
          class="recent-card"
          @click="router.push({ name: 'campaign' })"
        >
          <div class="recent-card-bg" />
          <div class="recent-card-content">
            <div class="recent-card-badge">Campagne</div>
            <div class="recent-card-title">{{ campaign.name }}</div>
            <div class="recent-card-meta">{{ campaign.description ?? 'Aucune description.' }}</div>
          </div>
        </div>
      </div>
    </section>

    <!-- Univers récents -->
    <section v-if="recentWorlds.length > 0">
      <div class="row justify-between items-center q-mb-md">
        <h6 class="section-title">Univers récents</h6>
        <q-btn
          flat
          dense
          label="Voir tout"
          color="primary"
          no-caps
          icon-right="mdi-chevron-right"
          @click="router.push({ name: 'world' })"
        />
      </div>
      <div class="recent-grid">
        <div
          v-for="world in recentWorlds"
          :key="world.id ?? ''"
          class="recent-card"
          @click="router.push({ name: 'worldDetail', params: { id: world.id ?? '' } })"
        >
          <div
            class="recent-card-bg"
            :style="world.cover?.path ? `background-image: url(${world.cover.path})` : ''"
          />
          <div class="recent-card-content">
            <div class="recent-card-badge">Univers</div>
            <div class="recent-card-title">{{ world.name }}</div>
            <div class="recent-card-meta">{{ world.description ?? '' }}</div>
          </div>
        </div>
      </div>
    </section>
  </q-page>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { CampaignStore } from 'src/stores/campaign';
import { WorldStore } from 'src/stores/world';
import { CharacterStore } from 'src/stores/character';
import session from 'src/plugin/localStorage';

const router = useRouter();
const campaignStore = CampaignStore();
const worldStore = WorldStore();
const characterStore = CharacterStore();

const userName = computed(() => session.getUser()?.pseudo ?? 'Aventurier');

const totalCampaigns = computed(
  () => campaignStore.ownedCampaigns.length + campaignStore.sharedCampaigns.length,
);
const totalWorlds = computed(
  () => worldStore.ownedWorlds.length + worldStore.sharedWorlds.length,
);
const totalCharacters = computed(() => characterStore.ownedCharacters.length);

const recentCampaigns = computed(() =>
  [...campaignStore.ownedCampaigns, ...campaignStore.sharedCampaigns].slice(0, 3),
);

const recentWorlds = computed(() =>
  [...worldStore.ownedWorlds, ...worldStore.sharedWorlds].slice(0, 3),
);
</script>

<style scoped>
.home-page {
  position: relative;
  max-width: 1200px;
  margin: 0 auto;
}

.home-subtitle {
  color: #a08060;
  font-size: 15px;
  margin: 0;
}

/* Stats */
.stats-row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
  max-width: 600px;
}

.stat-card {
  background: rgba(26, 18, 9, 0.7);
  border: 1px solid rgba(229, 91, 19, 0.12);
  border-radius: 10px;
  padding: 20px 16px;
  text-align: center;
  cursor: pointer;
  transition: all 200ms ease;
}

.stat-card:hover {
  border-color: rgba(229, 91, 19, 0.3);
  transform: translateY(-3px);
  background: rgba(26, 18, 9, 0.9);
}

.stat-icon {
  color: #e55b13;
  margin-bottom: 8px;
}

.stat-value {
  font-size: 28px;
  font-weight: 600;
  color: #f0e8d8;
  line-height: 1;
  margin-bottom: 4px;
}

.stat-label {
  font-size: 12px;
  color: #a08060;
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

/* Section title */
.section-title {
  font-family: 'Gloock', serif;
  font-size: 16px;
  color: #f0e8d8;
  margin: 0;
}

/* Recent grid */
.recent-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 16px;
}

.recent-card {
  position: relative;
  height: 160px;
  border-radius: 10px;
  overflow: hidden;
  border: 1px solid rgba(229, 91, 19, 0.12);
  cursor: pointer;
  transition: all 200ms cubic-bezier(0.25, 0.8, 0.5, 1);
}

.recent-card:hover {
  border-color: rgba(229, 91, 19, 0.35);
  transform: translateY(-4px);
  box-shadow: 0 8px 32px rgba(229, 91, 19, 0.12);
}

.recent-card-bg {
  position: absolute;
  inset: 0;
  background: rgba(26, 18, 9, 0.9) center/cover no-repeat;
}

.recent-card-bg::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(to top, rgba(10, 7, 4, 0.95) 0%, rgba(10, 7, 4, 0.4) 100%);
}

.recent-card-content {
  position: relative;
  z-index: 2;
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  padding: 14px;
}

.recent-card-badge {
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #e55b13;
  margin-bottom: 4px;
}

.recent-card-title {
  font-family: 'Gloock', serif;
  font-size: 15px;
  color: #f0e8d8;
  line-height: 1.2;
  margin-bottom: 4px;
}

.recent-card-meta {
  font-size: 12px;
  color: #a08060;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  line-height: 1.4;
}

/* Empty state */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 48px 24px;
  border: 1px dashed rgba(229, 91, 19, 0.2);
  border-radius: 10px;
  text-align: center;
}

.empty-icon {
  color: rgba(229, 91, 19, 0.4);
}
</style>
