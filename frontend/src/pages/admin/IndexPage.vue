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
        <div class="hero-eyebrow">{{ t('admin.home.eyebrow') }}</div>
        <h1 class="hero-title">{{ t('admin.home.title') }}</h1>
        <p class="hero-subtitle">{{ t('admin.home.subtitle') }}</p>
      </div>
    </section>

    <!-- Admin sections: each card carries its own count -->
    <nav class="content-area" :aria-label="t('admin.home.sectionsLabel')">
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
            <div
              class="nav-card-meta"
              :class="{ 'nav-card-meta--error': loadState[section.name] === 'error' }"
            >
              <q-skeleton
                v-if="loadState[section.name] === 'loading'"
                type="text"
                width="96px"
                :aria-label="t('admin.home.loading')"
              />
              <template v-else-if="loadState[section.name] === 'error'">
                <q-icon name="mdi-alert-circle-outline" size="15px" />
                {{ t('admin.home.loadError') }}
              </template>
              <template v-else>{{ section.count }}</template>
            </div>
          </div>
          <div class="nav-card-arrow">
            <q-icon name="mdi-arrow-right" size="18px" />
          </div>
        </router-link>
      </div>
    </nav>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive } from 'vue';
import { useI18n } from 'vue-i18n';
import { AdminStore } from 'src/stores/admin';
import { ConditionStore } from 'src/stores/condition';
import { GameSystemStore } from 'src/stores/gameSystem';
import { CharacterTypeStore } from 'src/stores/characterType';
import notify from 'src/plugin/notify';
import { apiErrorMessage } from 'src/plugin/apiError';

type SectionName = 'users' | 'invitations' | 'conditions' | 'gameSystems' | 'characterTypes';
type LoadState = 'loading' | 'ok' | 'error';

const { t } = useI18n();
const adminStore = AdminStore();
const conditionStore = ConditionStore();
const gameSystemStore = GameSystemStore();
const characterTypeStore = CharacterTypeStore();

// One state per section: a slow or failed request must not show a fake "0".
const loadState = reactive<Record<SectionName, LoadState>>({
  users: 'loading',
  invitations: 'loading',
  conditions: 'loading',
  gameSystems: 'loading',
  characterTypes: 'loading',
});

const activeInvitations = computed(
  () => adminStore.invitations.filter((i) => !i.used && !i.isExpired).length
);

const sections = computed(() => [
  {
    name: 'users' as const,
    route: { name: 'adminUsers' },
    icon: 'mdi-account-multiple',
    title: t('admin.home.users.title'),
    description: t('admin.home.users.description'),
    count: t('admin.home.users.count', adminStore.users.length),
    color: 'indigo',
  },
  {
    name: 'invitations' as const,
    route: { name: 'adminInvitations' },
    icon: 'mdi-email-fast-outline',
    title: t('admin.home.invitations.title'),
    description: t('admin.home.invitations.description'),
    count: t('admin.home.invitations.count', activeInvitations.value),
    color: 'violet',
  },
  {
    name: 'conditions' as const,
    route: { name: 'adminConditions' },
    icon: 'mdi-shield-star-outline',
    title: t('admin.home.conditions.title'),
    description: t('admin.home.conditions.description'),
    count: t('admin.home.conditions.count', conditionStore.definitions.length),
    color: 'amber',
  },
  {
    name: 'gameSystems' as const,
    route: { name: 'adminGameSystems' },
    icon: 'mdi-dice-d20-outline',
    title: t('admin.home.gameSystems.title'),
    description: t('admin.home.gameSystems.description'),
    count: t('admin.home.gameSystems.count', gameSystemStore.systems.length),
    color: 'teal',
  },
  {
    name: 'characterTypes' as const,
    route: { name: 'adminCharacterTypes' },
    icon: 'mdi-account-cog-outline',
    title: t('admin.home.characterTypes.title'),
    description: t('admin.home.characterTypes.description'),
    count: t('admin.home.characterTypes.count', characterTypeStore.characterTypes.length),
    color: 'indigo',
  },
]);

async function track(name: SectionName, load: () => Promise<boolean>) {
  try {
    loadState[name] = (await load()) ? 'ok' : 'error';
  } catch (error: unknown) {
    loadState[name] = 'error';
    notify.errorNotify(apiErrorMessage(error));
  }
}

onMounted(() => {
  // Independent loads: one failure only marks its own card.
  void track('users', () => adminStore.fetchUsers());
  void track('invitations', () => adminStore.fetchInvitations());
  void track('conditions', () => conditionStore.fetchDefinitions());
  void track('gameSystems', async () => {
    await gameSystemStore.fetchAllAdmin();
    return true;
  });
  void track('characterTypes', async () => {
    await characterTypeStore.load();
    return true;
  });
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
  padding: 44px 52px 40px;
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
  color: #A5B4FC;
  margin-bottom: 10px;
}
.hero-title {
  font-family: 'Gloock', serif;
  font-size: 2.6rem;
  font-weight: 400;
  background: linear-gradient(135deg, #818CF8 0%, #A78BFA 50%, #F59E0B 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  margin: 0 0 10px;
  line-height: 1.2;
  overflow-wrap: anywhere;
}
.hero-subtitle {
  font-family: 'Inter', sans-serif;
  font-size: 14px;
  color: #C7D2FE;
  margin: 0;
  max-width: 640px;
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
}

/* Grid */
.nav-grid {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 380px), 1fr));
  gap: 16px;
}

/* Card */
.nav-card {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 20px;
  min-width: 0;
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
.nav-card:focus-visible {
  outline: 2px solid #6366F1;
  outline-offset: 2px;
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
  color: #8B5CF6;
}
.nav-card--amber .nav-card-icon-wrap {
  background: rgba(245, 158, 11, 0.12);
  border: 1px solid rgba(245, 158, 11, 0.20);
  color: #D97706;
}
.nav-card--teal .nav-card-icon-wrap {
  background: rgba(20, 184, 166, 0.12);
  border: 1px solid rgba(20, 184, 166, 0.20);
  color: #0D9488;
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
  color: #4B5563;
  line-height: 1.4;
}
.nav-card-meta {
  display: flex;
  align-items: center;
  gap: 4px;
  min-height: 20px;
  margin-top: 8px;
  font-family: 'Inter', sans-serif;
  font-size: 12px;
  font-weight: 600;
  color: #4F46E5;
}
.nav-card-meta--error { color: #B91C1C; }

.nav-card-arrow {
  color: #6B7280;
  flex-shrink: 0;
  transition: transform 150ms, color 150ms;
}
.nav-card:hover .nav-card-arrow {
  color: #6366F1;
  transform: translateX(4px);
}

@media (max-width: 1023px) {
  .admin-index-page { padding: 16px; gap: 20px; }
  .hero-section { padding: 32px 28px 28px; }
  .content-area { padding: 20px; }
}

@media (max-width: 599px) {
  .admin-index-page { padding: 12px; gap: 14px; }
  .hero-section { padding: 24px 20px 22px; border-radius: 16px; }
  .hero-title { font-size: 1.75rem; }
  .content-area { padding: 12px; border-radius: 16px; }
  .nav-card { padding: 16px; gap: 12px; }
  .nav-card-icon-wrap { width: 40px; height: 40px; }
}
</style>
