<template>
  <q-page class="admin-index-page">
    <div class="page-orb page-orb--a" />
    <div class="page-orb page-orb--b" />

    <!-- Hero -->
    <section class="hero-section">
      <div class="hero-orb hero-orb--1" />
      <div class="hero-orb hero-orb--2" />
      <div class="hero-orb hero-orb--3" />
      <div class="hero-content">
        <div class="hero-eyebrow">Panneau de contrôle</div>
        <h1 class="hero-title">Administration</h1>
        <p class="hero-subtitle">Gérez les utilisateurs, invitations, conditions et systèmes de jeu.</p>
        <div class="hero-stats">
          <router-link :to="{ name: 'adminUsers' }" class="hero-stat">
            <span class="hero-stat-value">{{ adminStore.users.length }}</span>
            <span class="hero-stat-label">utilisateurs</span>
          </router-link>
          <div class="hero-stat-sep" />
          <router-link :to="{ name: 'adminInvitations' }" class="hero-stat">
            <span class="hero-stat-value">{{ activeInvitations }}</span>
            <span class="hero-stat-label">invitations actives</span>
          </router-link>
          <div class="hero-stat-sep" />
          <router-link :to="{ name: 'adminConditions' }" class="hero-stat">
            <span class="hero-stat-value">{{ conditionStore.definitions.length }}</span>
            <span class="hero-stat-label">conditions</span>
          </router-link>
        </div>
      </div>
    </section>

    <!-- Sections admin -->
    <div class="content-area">
      <div class="section-header">
        <q-icon name="mdi-view-grid-outline" size="20px" color="primary" style="opacity: 0.75" />
        <span class="section-title">Sections</span>
      </div>
      <div class="nav-grid">
        <router-link
          v-for="section in sections"
          :key="section.name"
          :to="section.route"
          class="nav-card"
          :class="`nav-card--${section.color}`"
        >
          <div class="nav-card-icon-wrap">
            <q-icon :name="section.icon" size="26px" />
          </div>
          <div class="nav-card-body">
            <div class="nav-card-title">{{ section.title }}</div>
            <div class="nav-card-desc">{{ section.description }}</div>
          </div>
          <div class="nav-card-arrow">
            <q-icon name="mdi-arrow-right" size="18px" />
          </div>
          <div v-if="section.badge !== null" class="nav-card-badge">
            {{ section.badge }}
          </div>
        </router-link>
      </div>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { AdminStore } from 'src/stores/admin';
import { ConditionStore } from 'src/stores/condition';
import { GameSystemStore } from 'src/stores/gameSystem';

const adminStore = AdminStore();
const conditionStore = ConditionStore();
const gameSystemStore = GameSystemStore();

const activeInvitations = computed(
  () => adminStore.invitations.filter((i) => !i.used && !i.isExpired).length
);

const sections = computed(() => [
  {
    name: 'users',
    route: { name: 'adminUsers' },
    icon: 'mdi-account-multiple',
    title: 'Utilisateurs',
    description: 'Gérer les comptes, rôles et accès.',
    color: 'indigo',
    badge: adminStore.users.length || null,
  },
  {
    name: 'invitations',
    route: { name: 'adminInvitations' },
    icon: 'mdi-email-fast-outline',
    title: 'Invitations',
    description: 'Créer et gérer les liens d\'inscription.',
    color: 'violet',
    badge: adminStore.invitations.filter((i) => !i.used && !i.isExpired).length || null,
  },
  {
    name: 'conditions',
    route: { name: 'adminConditions' },
    icon: 'mdi-shield-star-outline',
    title: 'Conditions',
    description: 'Effets visuels appliqués aux tokens.',
    color: 'amber',
    badge: conditionStore.definitions.length || null,
  },
  {
    name: 'gameSystems',
    route: { name: 'adminGameSystems' },
    icon: 'mdi-dice-d20-outline',
    title: 'Systèmes de jeu',
    description: 'Visibilité, ordre et métadonnées des systèmes de jeu.',
    color: 'teal',
    badge: gameSystemStore.systems.length || null,
  },
]);

onMounted(async () => {
  await Promise.all([
    adminStore.fetchUsers(),
    adminStore.fetchInvitations(),
    conditionStore.fetchDefinitions(),
    gameSystemStore.fetchAllAdmin(),
  ]);
});
</script>

<style scoped>
.admin-index-page {
  position: relative;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 28px;
  overflow: hidden;
}

/* Orbes page */
.page-orb {
  position: fixed;
  border-radius: 50%;
  pointer-events: none;
  z-index: 0;
}
.page-orb--a {
  top: 30%;
  right: -100px;
  width: 480px;
  height: 380px;
  background: radial-gradient(ellipse, rgba(99, 102, 241, 0.07) 0%, transparent 70%);
}
.page-orb--b {
  bottom: 10%;
  left: 5%;
  width: 320px;
  height: 260px;
  background: radial-gradient(ellipse, rgba(167, 139, 250, 0.06) 0%, transparent 70%);
}

/* Hero */
.hero-section {
  position: relative;
  background: linear-gradient(135deg, #1A1542 0%, #2D1B69 45%, #1E1B4B 100%);
  border-radius: 20px;
  padding: 48px 52px 44px;
  overflow: hidden;
  z-index: 1;
}
.hero-orb {
  position: absolute;
  border-radius: 50%;
  pointer-events: none;
}
.hero-orb--1 {
  top: -60px; right: -80px;
  width: 280px; height: 220px;
  background: radial-gradient(ellipse, rgba(167, 139, 250, 0.28) 0%, transparent 70%);
}
.hero-orb--2 {
  bottom: -40px; left: 30%;
  width: 200px; height: 160px;
  background: radial-gradient(ellipse, rgba(99, 102, 241, 0.22) 0%, transparent 70%);
}
.hero-orb--3 {
  top: 10px; left: -40px;
  width: 160px; height: 120px;
  background: radial-gradient(ellipse, rgba(245, 158, 11, 0.07) 0%, transparent 70%);
}
.hero-content { position: relative; z-index: 1; }
.hero-eyebrow {
  font-family: 'Inter', sans-serif;
  font-size: 12px;
  font-weight: 500;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: rgba(165, 180, 252, 0.65);
  margin-bottom: 10px;
}
.hero-title {
  font-family: 'Gloock', serif;
  font-size: 2.6rem;
  font-weight: 400;
  background: linear-gradient(135deg, #6366F1 0%, #A78BFA 50%, #F59E0B 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  margin: 0 0 10px;
  line-height: 1.2;
}
.hero-subtitle {
  font-family: 'Inter', sans-serif;
  font-size: 14px;
  color: rgba(165, 180, 252, 0.65);
  margin: 0 0 28px;
}

.hero-stats {
  display: flex;
  align-items: center;
  gap: 0;
}
.hero-stat {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 0 24px 0 0;
  text-decoration: none;
  transition: opacity 150ms;
}
.hero-stat:first-child { padding-left: 0; }
.hero-stat:hover { opacity: 0.8; }
.hero-stat-value {
  font-family: 'Inter', sans-serif;
  font-size: 24px;
  font-weight: 700;
  color: #EEF2FF;
  line-height: 1;
}
.hero-stat-label {
  font-family: 'Inter', sans-serif;
  font-size: 12px;
  color: rgba(165, 180, 252, 0.60);
}
.hero-stat-sep {
  width: 1px;
  height: 36px;
  background: rgba(165, 180, 252, 0.16);
  margin: 0 24px 0 0;
  flex-shrink: 0;
}

/* Content area */
.content-area {
  position: relative;
  z-index: 1;
  background: rgba(255, 255, 255, 0.55);
  border: 1px solid rgba(255, 255, 255, 0.70);
  box-shadow:
    0 2px 12px rgba(99, 102, 241, 0.05),
    inset 0 1px 0 rgba(255, 255, 255, 0.80);
  border-radius: 20px;
  padding: 24px 28px 28px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.section-header {
  display: flex;
  align-items: center;
  gap: 8px;
}
.section-title {
  font-family: 'Gloock', serif;
  font-size: 19px;
  color: #1E1B4B;
}

/* Grid */
.nav-grid {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(380px, 1fr));
  gap: 16px;
}

/* Card */
.nav-card {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 20px 20px 20px 20px;
  background: rgba(255, 255, 255, 0.82);
  border: 1px solid rgba(255, 255, 255, 0.60);
  box-shadow:
    0 2px 8px rgba(99, 102, 241, 0.06),
    0 0 0 1px rgba(99, 102, 241, 0.08),
    inset 0 1px 0 rgba(255, 255, 255, 0.80);
  border-radius: 14px;
  text-decoration: none;
  cursor: pointer;
  transition: all 200ms cubic-bezier(0.25, 0.8, 0.5, 1);
  position: relative;
  overflow: hidden;
}
.nav-card:hover {
  transform: translateY(-3px);
  border-color: rgba(99, 102, 241, 0.25);
  box-shadow:
    0 8px 24px rgba(99, 102, 241, 0.12),
    0 0 0 1px rgba(99, 102, 241, 0.16),
    inset 0 1px 0 rgba(255, 255, 255, 0.90);
}

/* Icon wrap — couleur par section */
.nav-card-icon-wrap {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.nav-card--indigo .nav-card-icon-wrap {
  background: rgba(99, 102, 241, 0.12);
  border: 1px solid rgba(99, 102, 241, 0.20);
  color: #6366F1;
}
.nav-card--violet .nav-card-icon-wrap {
  background: rgba(167, 139, 250, 0.12);
  border: 1px solid rgba(167, 139, 250, 0.20);
  color: #A78BFA;
}
.nav-card--amber .nav-card-icon-wrap {
  background: rgba(245, 158, 11, 0.12);
  border: 1px solid rgba(245, 158, 11, 0.20);
  color: #F59E0B;
}
.nav-card--teal .nav-card-icon-wrap {
  background: rgba(20, 184, 166, 0.12);
  border: 1px solid rgba(20, 184, 166, 0.20);
  color: #14B8A6;
}

.nav-card-body { flex: 1; min-width: 0; }
.nav-card-title {
  font-family: 'Gloock', serif;
  font-size: 16px;
  color: #1E1B4B;
  margin-bottom: 3px;
  line-height: 1.3;
}
.nav-card-desc {
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  color: #6B7280;
  line-height: 1.4;
}

.nav-card-arrow {
  color: #9CA3AF;
  flex-shrink: 0;
  transition: transform 150ms, color 150ms;
}
.nav-card:hover .nav-card-arrow {
  color: #6366F1;
  transform: translateX(4px);
}

.nav-card-badge {
  position: absolute;
  top: 14px;
  right: 40px;
  background: rgba(99, 102, 241, 0.10);
  border: 1px solid rgba(99, 102, 241, 0.20);
  color: #6366F1;
  font-family: 'Inter', sans-serif;
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 9999px;
}
</style>
