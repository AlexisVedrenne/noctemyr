<template>
  <q-page class="world-detail-page">
    <!-- LOADING -->
    <div v-if="loading" class="loading-container column items-center justify-center">
      <q-spinner-grid color="accent" size="4rem" />
      <p class="q-mt-md" style="color: #a08060">Chargement de l'univers...</p>
    </div>

    <template v-else-if="world">
      <!-- HEADER IMMERSIF -->
      <div class="world-header">
        <div
          class="header-bg"
          :style="world.cover?.id ? `background-image: url('${api.defaults.baseURL}/media/file/${world.cover.id}')` : ''"
        />
        <div class="header-overlay" />
        <div class="header-content">
          <h1 class="world-title text-gradient">{{ world.name }}</h1>
          <p class="world-description">{{ world.description }}</p>
          <div class="row q-gutter-sm justify-center">
            <q-btn
              v-if="isOwner"
              no-caps unelevated
              icon="settings" label="Gérer"
              class="btn-manage"
              @click="editWorld"
            />
          </div>
        </div>
      </div>

      <!-- ONGLETS -->
      <div class="world-tabs-bar">
        <q-tabs
          v-model="tab"
          dense no-caps
          indicator-color="primary"
          active-color="primary"
          class="world-tabs"
        >
          <q-tab v-for="t in tabs" :key="t.name" :name="t.name" :icon="t.icon" :label="t.label" />
        </q-tabs>
      </div>

      <!-- CONTENU -->
      <q-tab-panels v-model="tab" animated transition-prev="fade" transition-next="fade" class="world-panels">
        <q-tab-panel name="lore" class="panel-inner">
          <LoreSection :worldId="world.id ?? ''" :isOwner="isOwner" />
        </q-tab-panel>
        <q-tab-panel name="timeline" class="panel-inner">
          <TimelineSection :worldId="world.id ?? ''" :isOwner="isOwner" />
        </q-tab-panel>
        <q-tab-panel name="campaigns" class="panel-inner">
          <CampaignList :campaigns="world.campaigns ?? []" :isOwner="isOwner" @refresh="refresh" />
        </q-tab-panel>
        <q-tab-panel name="characters" class="panel-inner">
          <WorldCharactersSection :worldId="world.id ?? ''" :isOwner="isOwner" />
        </q-tab-panel>
        <q-tab-panel name="members" class="panel-inner">
          <MemberList :members="players ?? []" :owner="world.owner ?? null" />
        </q-tab-panel>
      </q-tab-panels>
    </template>
  </q-page>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useRoute } from 'vue-router';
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
import { api } from 'boot/axios';

const worldStore = WorldStore();
const route = useRoute();

const tab = ref('lore');
const world = ref<WorldDto>();
const loading = ref(true);
const isOwner = ref(false);
const players = ref<UserDto[]>();

const tabs = [
  { name: 'lore', label: 'Lore', icon: 'menu_book' },
  { name: 'timeline', label: 'Chronologie', icon: 'timeline' },
  { name: 'characters', label: 'Personnages', icon: 'people' },
  { name: 'campaigns', label: 'Campagnes', icon: 'map' },
  { name: 'members', label: 'Membres', icon: 'group' },
];

// switchTab no longer needed — q-tabs handles it


onMounted(async () => {
  await refresh();
});

async function refresh() {
  try {
    world.value = await worldStore.fetch(route.params.id as string);
    players.value = await worldStore.fetchAllPlayer(world.value?.id ?? '');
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
  background: #0a0704;
  min-height: 100vh;
  color: #f0e8d8;
}

.loading-container {
  min-height: 60vh;
}

// ---- Header ----
.world-header {
  position: relative;
  height: 340px;
  overflow: hidden;
}

.header-bg {
  position: absolute;
  inset: 0;
  background-color: #1a1209;
  background-size: cover;
  background-position: center;
  filter: blur(2px) brightness(0.5);
  transform: scale(1.04);
}

.header-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(to bottom, rgba(10, 7, 4, 0.2) 0%, #0a0704 100%);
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
  font-size: 2.8rem;
  font-weight: 400;
  margin: 0 0 8px;
  line-height: 1.1;
}

.world-description {
  color: #a08060;
  font-size: 0.95rem;
  max-width: 560px;
  margin: 0 0 20px;
  line-height: 1.5;
}

.btn-manage {
  background: rgba(229, 91, 19, 0.15);
  border: 1px solid rgba(229, 91, 19, 0.35);
  color: #e55b13;
  font-size: 0.82rem;
  padding: 6px 16px;
  border-radius: 6px;
  transition: background 150ms ease, border-color 150ms ease;

  &:hover {
    background: rgba(229, 91, 19, 0.25);
    border-color: rgba(229, 91, 19, 0.6);
  }
}

// ---- Onglets ----
.world-tabs-bar {
  background: #0a0704;
  border-bottom: 1px solid rgba(229, 91, 19, 0.12);
  position: sticky;
  top: 0;
  z-index: 10;
  padding: 0 24px;
}

.world-tabs {
  :deep(.q-tab) {
    color: #6b5740;
    font-size: 0.82rem;
    font-weight: 600;
    letter-spacing: 0.03em;
    padding: 0 18px;
    min-height: 48px;
    transition: color 150ms ease;

    &:hover { color: #a08060; }
    &.q-tab--active { color: #e55b13; }
  }

  :deep(.q-tabs__content) { flex-wrap: nowrap; }
}

// ---- Contenu panels ----
.world-panels {
  background: #0a0704 !important;

  :deep(.q-tab-panel) { padding: 0; }
}

.panel-inner {
  padding: 40px 48px;
  max-width: 1100px;
  margin: 0 auto;

  @media (max-width: 768px) {
    padding: 24px 16px;
  }
}

// Gradient titre (partagé)
.text-gradient {
  background: linear-gradient(135deg, #e55b13 0%, #c9a227 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}
</style>
