<template>
  <q-page class="world-page">

    <!-- Loading -->
    <div v-if="loading" class="world-state" role="status">
      <q-spinner-dots color="primary" size="3rem" />
      <p>{{ t('world.detail.loading') }}</p>
    </div>

    <!-- Unknown world, or no access -->
    <div v-else-if="!world" class="world-state">
      <q-icon name="mdi-earth-off" size="3rem" class="state-icon" />
      <p>{{ t('world.detail.notFound') }}</p>
      <q-btn unelevated no-caps color="primary" icon="mdi-arrow-left" :label="t('world.detail.backToWorlds')" :to="{ name: 'world' }" />
    </div>

    <template v-else>
      <WorldStage
        :name="world.name ?? ''"
        :description="(world.description ?? '').trim()"
        :owned="isOwner"
        :ambiance="ambiance"
        :cover-url="world.cover?.id ? mediaUrl(world.cover.id) : null"
        :stats="stats"
        @edit="editWorld"
        @tab="pickTab"
      />

      <!-- Sticky tabs under the stage, one count each -->
      <div class="world-tabs-bar">
        <q-tabs
          :model-value="tab"
          no-caps
          inline-label
          align="left"
          outside-arrows
          mobile-arrows
          class="world-tabs"
          active-class="world-tab--active"
          indicator-color="primary"
          :aria-label="t('world.detail.tabsLabel')"
          @update:model-value="pickTab"
        >
          <q-tab v-for="tb in tabs" :key="tb.name" :name="tb.name" :icon="tb.icon" :label="tb.label" class="world-tab">
            <span class="seuil-count tab-count">{{ tb.count }}</span>
          </q-tab>
        </q-tabs>
      </div>

      <q-tab-panels v-model="tab" animated transition-prev="fade" transition-next="fade" class="world-panels">
        <q-tab-panel name="lore" class="world-panel">
          <LoreSection :world-id="worldId" :is-owner="isOwner" preloaded />
        </q-tab-panel>
        <q-tab-panel name="timeline" class="world-panel">
          <TimelineSection :world-id="worldId" :is-owner="isOwner" preloaded />
        </q-tab-panel>
        <q-tab-panel name="characters" class="world-panel">
          <WorldCharactersSection :world-id="worldId" :is-owner="isOwner" :owner-id="world.owner?.id ?? null" :colors="playerColors" preloaded />
        </q-tab-panel>
        <q-tab-panel name="campaigns" class="world-panel">
          <CampaignList :world-id="worldId" :tables="worldTables" :is-owner="isOwner" @changed="refresh" />
        </q-tab-panel>
        <q-tab-panel name="members" class="world-panel">
          <MemberList :members="members" :owner="world.owner ?? null" />
        </q-tab-panel>
      </q-tab-panels>
    </template>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { WorldStore } from 'src/stores/world';
import { LoreStore } from 'src/stores/lore';
import { TimelineStore } from 'src/stores/timeline';
import { CharacterStore } from 'src/stores/character';
import session from 'src/plugin/localStorage';
import { mediaUrl } from 'src/utils/mediaUrl';
import type { WorldDto } from 'src/interfaces/api/world/worldDto';
import WorldStage, { type WorldStat } from 'src/components/worlds/WorldStage.vue';
import LoreSection from 'src/components/worlds/LoreSection.vue';
import TimelineSection from 'src/components/worlds/TimelineSection.vue';
import WorldCharactersSection from 'src/components/worlds/WorldCharactersSection.vue';
import CampaignList from 'src/components/worlds/CampaignList.vue';
import MemberList from 'src/components/worlds/MemberList.vue';
import { toMembers } from 'src/components/worlds/worldMembers';
import { useTables } from 'src/composables/campaigns/useTables';
import { useWorldActions } from 'src/composables/worlds/useWorldActions';
import { DEFAULT_WORLD_AMBIANCE } from 'src/composables/worlds/useWorlds';
import { useAmbianceSound } from 'src/ambiances/useAmbianceSound';

type WorldTab = 'lore' | 'timeline' | 'characters' | 'campaigns' | 'members';
const TAB_NAMES: WorldTab[] = ['lore', 'timeline', 'characters', 'campaigns', 'members'];
/** Running first, then paused, in preparation, ended (as on the campaigns page). */
const STATUS_ORDER = { active: 0, paused: 1, prep: 2, ended: 3 } as const;

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const worldStore = WorldStore();
const loreStore = LoreStore();
const timelineStore = TimelineStore();
const characterStore = CharacterStore();
const { tables } = useTables();
const { editWorld: openWorldForm } = useWorldActions();
const { setAmbiance, play } = useAmbianceSound();

// The tab lives in the address (?tab=...): reload, back button and links keep it.
const tabFromQuery = (): WorldTab => {
  const q = route.query.tab;
  return typeof q === 'string' && (TAB_NAMES as string[]).includes(q) ? (q as WorldTab) : 'lore';
};
const tab = ref<WorldTab>(tabFromQuery());
watch(() => route.query.tab, () => { tab.value = tabFromQuery(); });
function pickTab(value: string | number) {
  const next = String(value) as WorldTab;
  if (!TAB_NAMES.includes(next) || next === tab.value) return;
  play('page');
  tab.value = next;
  void router.replace({ query: { ...route.query, tab: next === 'lore' ? undefined : next } });
}

const worldId = computed(() => String(route.params.id ?? ''));
const world = ref<WorldDto>();
const loading = ref(true);
const userId = session.getUser()?.id ?? null;
const isOwner = computed(() => !!world.value?.owner?.id && world.value.owner.id === userId);

/** The world's tables the user can open: running first, latest first within a status. */
const worldTables = computed(() => tables.value
  .filter((tb) => tb.worldId === worldId.value)
  .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || b.updatedAt.localeCompare(a.updatedAt)));
/** Scenery and music: the latest campaign's ambiance. */
const ambiance = computed(() => [...worldTables.value].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]?.ambiance
  ?? DEFAULT_WORLD_AMBIANCE);
watch([ambiance, () => !!world.value], ([key, shown]) => setAmbiance(shown ? key : null), { immediate: true });
onBeforeUnmount(() => setAmbiance(null));

const members = computed(() => toMembers(world.value?.campaigns ?? [], world.value?.owner?.id ?? null));
/** A player's colour (their first chosen one in the world's campaigns). */
const playerColors = computed<Record<string, string>>(() => Object.fromEntries(members.value.map((m) => [m.id, m.color])));

const counts = computed<Record<WorldTab, number>>(() => ({
  lore: loreStore.articles.length,
  timeline: timelineStore.events.length,
  characters: characterStore.loreCharacters.length,
  campaigns: worldTables.value.length,
  members: members.value.length + (world.value?.owner ? 1 : 0),
}));

const tabs = computed(() => [
  { name: 'lore', label: t('world.detail.tabs.lore'), icon: 'mdi-book-open-variant' },
  { name: 'timeline', label: t('world.detail.tabs.timeline'), icon: 'mdi-timeline-clock-outline' },
  { name: 'characters', label: t('world.detail.tabs.characters'), icon: 'mdi-account-group' },
  { name: 'campaigns', label: t('world.detail.tabs.campaigns'), icon: 'mdi-map' },
  { name: 'members', label: t('world.detail.tabs.members'), icon: 'mdi-account-multiple' },
].map((x) => ({ ...x, count: counts.value[x.name as WorldTab] })));

const stats = computed<WorldStat[]>(() => [
  { tab: 'campaigns', value: counts.value.campaigns, label: t('home.worlds.campaigns', counts.value.campaigns) },
  { tab: 'lore', value: counts.value.lore, label: t('home.worlds.lore', counts.value.lore) },
  { tab: 'timeline', value: counts.value.timeline, label: t('home.worlds.events', counts.value.timeline) },
  { tab: 'characters', value: counts.value.characters, label: t('world.characters.count', counts.value.characters) },
  { tab: 'members', value: counts.value.members, label: t('world.detail.membersCount', counts.value.members) },
]);

/** The world, then its lore, timeline and characters at once (the numbers need them all). */
async function load() {
  const id = worldId.value;
  if (!id) return;
  try {
    const w = await worldStore.fetch(id) as WorldDto | undefined;
    if (worldId.value !== id) return;
    world.value = w;
    if (!w) return;
    const owner = w.owner?.id === userId;
    await Promise.all([
      loreStore.fetchByWorld(id),
      timelineStore.fetchByWorld(id),
      owner ? characterStore.fetchAllByWorld(id) : characterStore.fetchLoreByWorld(id),
    ]);
  } finally {
    if (worldId.value === id) loading.value = false;
  }
}

/** Reads the world again (name, cover, campaigns and their players). */
async function refresh() {
  const w = await worldStore.fetch(worldId.value) as WorldDto | undefined;
  if (w) world.value = w;
}

// Another world on the same page (link, back button): load it.
watch(worldId, (id, prev) => {
  if (!id || id === prev) return;
  loading.value = true;
  world.value = undefined;
  void load();
}, { immediate: true });

function editWorld() {
  if (world.value) openWorldForm(world.value, () => { void refresh(); });
}
</script>

<style scoped>
.world-page { min-height: 100vh; background: var(--night-0); }

.world-state {
  min-height: 60vh; padding: 24px;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; text-align: center;
}
.world-state p { margin: 0; color: var(--ink-muted); }
.state-icon { color: var(--gold); opacity: 0.6; }

/* --- Tabs: night bar, gold indicator, stuck under the top once scrolled --- */
.world-tabs-bar {
  position: sticky; top: 0; z-index: 10;
  background: rgba(4, 8, 15, 0.96);
  border-bottom: 1px solid var(--line-soft);
  padding: 0 40px;
}
.world-tab { min-height: 56px; padding: 0 16px; color: var(--ink-muted); font-family: var(--font-display); }
.world-tab :deep(.q-tab__label) { font-size: 1.05rem; font-weight: 400; }
.world-tab :deep(.q-tab__icon) { font-size: 18px; }
.world-tab :deep(.q-tab__indicator) { height: 2px; }
.world-tab--active { color: var(--gold); }
.tab-count { margin-left: 8px; font-family: var(--font-mono); color: var(--ink); }

.world-panels { background: transparent !important; }
/* Aligned with the stage text and the tabs. */
.world-panel { padding: 40px 48px 64px; }

@media (max-width: 760px) {
  .world-tabs-bar { padding: 0; }
  .world-panel { padding: 24px 16px 96px; }
}
</style>
