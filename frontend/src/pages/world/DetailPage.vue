<template>
  <q-page class="world-detail-page">

    <!-- Loading -->
    <div v-if="loading" class="loading-container column items-center justify-center">
      <q-spinner-grid color="primary" size="3rem" />
      <p class="loading-text q-mt-md">{{ $t('world.detail.loading') }}</p>
    </div>

    <!-- Unknown world, or no access -->
    <div v-else-if="!world" class="not-found column items-center justify-center">
      <q-icon name="mdi-earth-off" size="3rem" class="not-found-icon" />
      <p class="not-found-text">{{ $t('world.detail.notFound') }}</p>
      <q-btn unelevated rounded no-caps color="primary" icon="mdi-arrow-left" :label="$t('world.detail.backToWorlds')" :to="{ name: 'world' }" />
    </div>

    <template v-else>

      <!-- Header immersif -->
      <div class="world-header">
        <div
          class="header-bg"
          :style="world.cover?.id
            ? `background-image: url('${mediaUrl(world.cover.id)}')`
            : ''"
          :class="{ 'header-bg--placeholder': !world.cover?.id }"
        />
        <div class="header-overlay" />
        <div class="header-content">
          <h1 class="world-title">{{ world.name }}</h1>
          <p class="world-description">{{ world.description }}</p>
          <q-btn
            v-if="isOwner"
            no-caps rounded unelevated
            icon="mdi-cog-outline"
            :label="$t('world.detail.manageBtn')"
            class="btn-manage"
            @click="editWorld"
          />
        </div>
      </div>

      <!-- Tabs bar sticky -->
      <div class="world-tabs-bar">
        <q-tabs
          v-model="tab"
          dense no-caps
          indicator-color="primary"
          active-color="primary"
          :align="isMobile ? 'left' : 'center'"
          outside-arrows
          mobile-arrows
          class="world-tabs"
        >
          <q-tab v-for="t in tabs" :key="t.name" :name="t.name" :icon="t.icon" :label="t.label" />
        </q-tabs>
      </div>

      <!-- Panels -->
      <q-tab-panels v-model="tab" animated transition-prev="fade" transition-next="fade" class="world-panels">
        <q-tab-panel name="lore" class="panel-inner">
          <LoreSection :worldId="world.id ?? ''" :isOwner="isOwner" />
        </q-tab-panel>
        <q-tab-panel name="timeline" class="panel-inner">
          <TimelineSection :worldId="world.id ?? ''" :isOwner="isOwner" />
        </q-tab-panel>
        <q-tab-panel name="characters" class="panel-inner">
          <WorldCharactersSection :worldId="world.id ?? ''" :isOwner="isOwner" />
        </q-tab-panel>
        <q-tab-panel name="campaigns" class="panel-inner">
          <CampaignList :campaigns="world.campaigns ?? []" :isOwner="isOwner" @refresh="refresh" />
        </q-tab-panel>
        <q-tab-panel name="members" class="panel-inner">
          <MemberList :members="players ?? []" :owner="world.owner ?? null" />
        </q-tab-panel>
      </q-tab-panels>

    </template>
  </q-page>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useScreen } from 'src/composables/useScreen';
import { WorldStore } from 'src/stores/world';
import session from 'src/plugin/localStorage';
import LoreSection from 'src/components/worlds/LoreSection.vue';
import TimelineSection from 'src/components/worlds/TimelineSection.vue';
import WorldCharactersSection from 'src/components/worlds/WorldCharactersSection.vue';
import CampaignList from 'src/components/worlds/CampaignList.vue';
import MemberList from 'src/components/worlds/MemberList.vue';
import WorldForm from 'src/components/form/world/WorldForm.vue';
import type { WorldDto } from 'src/interfaces/api/world/worldDto';
import type { UserDto } from 'src/interfaces/api/user/userDto';
import dialog from 'src/plugin/dialog';
import { mediaUrl } from 'src/utils/mediaUrl';

const { t } = useI18n();
const worldStore = WorldStore();
const route = useRoute();
const router = useRouter();
const { isMobile } = useScreen();

// The tab lives in the address (?tab=...): reload, back button and links keep it.
const TAB_NAMES = ['lore', 'timeline', 'characters', 'campaigns', 'members'];
const tabFromQuery = () => (typeof route.query.tab === 'string' && TAB_NAMES.includes(route.query.tab) ? route.query.tab : 'lore');
const tab = ref(tabFromQuery());
watch(tab, (value) => {
  if (value === tabFromQuery()) return;
  void router.replace({ query: { ...route.query, tab: value === 'lore' ? undefined : value } });
});
watch(() => route.query.tab, () => { tab.value = tabFromQuery(); });
const world = ref<WorldDto>();
const loading = ref(true);
const isOwner = ref(false);
const players = ref<UserDto[]>();

const tabs = computed(() => [
  { name: 'lore',       label: t('world.detail.tabs.lore'),        icon: 'mdi-book-open-variant' },
  { name: 'timeline',   label: t('world.detail.tabs.timeline'),    icon: 'mdi-timeline' },
  { name: 'characters', label: t('world.detail.tabs.characters'),  icon: 'mdi-account-group' },
  { name: 'campaigns',  label: t('world.detail.tabs.campaigns'),   icon: 'mdi-map' },
  { name: 'members',    label: t('world.detail.tabs.members'),     icon: 'mdi-account-multiple' },
]);

onMounted(async () => {
  await refresh();
});

// Another world on the same page (link, back button): load it.
watch(() => route.params.id, async (id, prev) => {
  if (!id || id === prev) return;
  loading.value = true;
  world.value = undefined;
  await refresh();
});
async function refresh() {
  try {
    world.value = await worldStore.fetch(route.params.id as string);
    players.value = world.value ? await worldStore.fetchAllPlayer(world.value.id ?? '') : [];
    const s = session.getSession();
    isOwner.value = world.value?.owner?.id === s?.user.id;
  } finally {
    loading.value = false;
  }
}

function editWorld() {
  dialog.showDialogComponent(
    WorldForm,
    async () => { await refresh(); },
    { world: world.value, mode: 'edit' } as unknown as Record<string, unknown>,
  );
}
</script>

<style scoped lang="scss">
.world-detail-page {
  background: var(--color-bg-base);
  min-height: 100vh;
  color: var(--color-text-primary);
}

/* ── Loading ── */
.loading-container {
  min-height: 60vh;
}

.loading-text {
  font-family: 'Inter', sans-serif;
  font-size: 14px;
  color: var(--color-text-muted);
}

/* ── Header immersif ── */
.world-header {
  position: relative;
  height: 320px;
  overflow: hidden;

  @media (max-width: 599px) {
    height: 220px;
  }
}

.header-bg {
  position: absolute;
  inset: 0;
  background-color: #1E1B4B;
  background-size: cover;
  background-position: center;
  filter: blur(2px) brightness(0.45);
  transform: scale(1.04);

  &--placeholder {
    background: linear-gradient(135deg, #1A1542 0%, #2D1B69 50%, #1E1B4B 100%);
    filter: none;
    transform: none;
  }
}

.header-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    to bottom,
    rgba(20, 17, 56, 0.20) 0%,
    rgba(15, 14, 26, 0.96) 100%
  );
}

.header-content {
  position: relative;
  z-index: 1;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  padding-bottom: 32px;
  text-align: center;
}

.world-title {
  font-family: 'Gloock', serif;
  font-size: clamp(1.5rem, 5vw, 2.5rem);
  font-weight: 400;
  color: #EEF2FF;
  margin: 0 0 10px;
  line-height: 1.1;
  letter-spacing: -0.01em;
}

.world-description {
  font-family: 'Inter', sans-serif;
  color: rgba(165, 180, 252, 0.65);
  font-size: 15px;
  max-width: 560px;
  margin: 0 0 20px;
  line-height: 1.5;
  padding: 0 12px;

  @media (max-width: 599px) {
    font-size: 13px;
    max-width: 100%;
  }
}

.btn-manage {
  background: rgba(99, 102, 241, 0.18) !important;
  border: 1px solid rgba(99, 102, 241, 0.40) !important;
  color: #A5B4FC !important;
  font-family: 'Inter', sans-serif;
  font-size: 13px !important;
  padding: 6px 18px !important;
  transition: all 150ms ease !important;

  &:hover {
    background: rgba(99, 102, 241, 0.30) !important;
    border-color: rgba(99, 102, 241, 0.65) !important;
    color: #C4B5FD !important;
  }
}

/* ── Tabs bar sticky ── */
.world-tabs-bar {
  background: var(--color-bg-surface);
  backdrop-filter: blur(12px) saturate(1.4);
  -webkit-backdrop-filter: blur(12px) saturate(1.4);
  border-bottom: 1px solid var(--color-border);
  position: sticky;
  top: 0;
  z-index: 10;
  padding: 0 24px;

  @media (max-width: 599px) {
    padding: 0 8px;
  }
}

.world-tabs {
  :deep(.q-tab) {
    font-family: 'Inter', sans-serif;
    color: var(--color-text-muted);
    font-size: 13px;
    font-weight: 500;
    letter-spacing: 0.02em;
    padding: 0 16px;
    min-height: 48px;
    transition: color 150ms ease;

    &:hover { color: var(--color-text-secondary); }
    &.q-tab--active { color: var(--color-primary); }
  }

  :deep(.q-tab__indicator) { background: var(--color-primary); }
  :deep(.q-tabs__content) { flex-wrap: nowrap; }
}

/* ── Panels ── */
.world-panels {
  background: var(--color-bg-base) !important;
}

.panel-inner {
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

.not-found {
  min-height: 60vh;
  gap: 16px;
  padding: 24px;
  text-align: center;
}

.not-found-icon {
  color: var(--color-primary);
  opacity: 0.5;
}

.not-found-text {
  margin: 0;
  color: var(--color-text-muted);
  font-size: 15px;
}
</style>
