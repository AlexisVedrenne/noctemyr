<template>
  <q-page class="seuil-list-page">
    <header class="seuil-head">
      <div class="seuil-head-title">
        <p class="seuil-kicker">{{ t('character.page.eyebrow') }}</p>
        <h1>{{ t('character.page.heading') }}</h1>
      </div>
      <q-input
        v-model="search"
        dense
        outlined
        dark
        clearable
        class="seuil-search"
        :placeholder="t('home.search.placeholder')"
        :aria-label="t('character.page.searchLabel')"
      >
        <template #prepend><q-icon name="mdi-magnify" /></template>
      </q-input>
    </header>

    <div class="seuil-filters">
      <div class="seuil-pills" role="group" :aria-label="t('character.page.filter')">
        <button
          v-for="f in filters"
          :key="f.id"
          type="button"
          class="seuil-pill"
          :aria-pressed="world === f.id"
          @click="pickWorld(f.id)"
        >
          {{ f.label }}
          <span class="seuil-count">{{ f.count }}</span>
        </button>
      </div>
      <p class="create-hint"><q-icon name="mdi-information-outline" size="16px" />{{ t('character.page.createHint') }}</p>
    </div>

    <!-- Always there: useTilt listens on it from the start. -->
    <div ref="grid">
      <div v-if="loading" class="chars-state" role="status">
        <q-spinner-dots color="primary" size="2.5rem" />
      </div>
      <ul v-else-if="shown.length" :key="world" class="chars-grid">
        <li v-for="(c, i) in shown" :key="c.id" class="char-in" :style="{ '--i': Math.min(i, 10) }">
          <CharacterPortrait
            :name="c.name"
            :label="t('character.page.open', { name: c.name })"
            :type="c.type"
            :initial="c.initial"
            :color="c.color"
            :portrait-url="c.portraitUrl"
            :caption="c.caption"
            :badges="c.badges"
            @open="openCharacter(c.id)"
          />
        </li>
      </ul>
      <!-- Nothing matches the search or the world: say it, offer to clear. -->
      <div v-else-if="views.length" class="seuil-list-empty">
        <p>{{ t('character.page.noMatch') }}</p>
        <q-btn flat no-caps :label="t('campaign.page.clearFilters')" @click="clearFilters" />
      </div>
      <!-- No character at all. -->
      <div v-else class="seuil-list-empty">
        <p>{{ t('character.page.emptyText') }}</p>
        <p class="hint">{{ t('character.page.emptySub') }}</p>
      </div>
    </div>

    <CharacterDetail
      :character="active?.dto ?? null"
      :ambiance="active?.ambiance ?? DEFAULT_WORLD_AMBIANCE"
      :cover-url="active?.coverUrl ?? null"
      :portrait-url="active?.portraitUrl ?? null"
      :color="active?.color ?? ''"
      :world-id="active?.worldId || null"
      :world-name="active?.worldName ?? ''"
      :owns-world="!!active && ownsWorld(active.worldId)"
      @close="closeCharacter"
    />
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { CharacterStore } from 'src/stores/character';
import { WorldStore } from 'src/stores/world';
import { CampaignStore } from 'src/stores/campaign';
import session from 'src/plugin/localStorage';
import type { CharacterDto } from 'src/interfaces/api/world/characterDto';
import type { AmbianceKey } from 'src/ambiances/catalog';
import CharacterPortrait from 'src/components/character/CharacterPortrait.vue';
import CharacterDetail from 'src/components/character/CharacterDetail.vue';
import { mediaUrl } from 'src/utils/mediaUrl';
import { useTables } from 'src/composables/campaigns/useTables';
import { useTilt } from 'src/composables/ui/useTilt';
import { DEFAULT_WORLD_AMBIANCE } from 'src/composables/worlds/useWorlds';
import { useAmbianceSound } from 'src/ambiances/useAmbianceSound';
import { colorFor, fold, initialOf } from 'src/components/home/homeModel';

interface CharacterView {
  id: string;
  dto: CharacterDto;
  name: string;
  type: string;
  initial: string;
  color: string;
  portraitUrl: string | null;
  caption: string;
  badges: { label: string; icon: string }[];
  worldId: string;
  worldName: string;
  ambiance: AmbianceKey;
  coverUrl: string | null;
  updatedAt: string;
}

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const characterStore = CharacterStore();
const worldStore = WorldStore();
const campaignStore = CampaignStore();
const { tables } = useTables();
const { play } = useAmbianceSound();
const userId = session.getUser()?.id ?? '';

const loading = ref(true);
onMounted(async () => {
  await characterStore.fetchAll();
  loading.value = false;
});

const grid = ref<HTMLElement | null>(null);
useTilt(grid);

const ownsWorld = (worldId: string) => !!worldId && worldStore.ownedWorlds.some((w) => w.id === worldId);

/** The user's colour at a table (the one they chose there), else theirs by default. */
function myColorIn(campaignId: string | null | undefined): string {
  const c = [...campaignStore.ownedCampaigns, ...campaignStore.sharedCampaigns].find((x) => x.id === campaignId);
  return colorFor(userId, c?.players?.find((p) => p.id === userId)?.color ?? null);
}

function toView(c: CharacterDto): CharacterView {
  const names = (c.campaigns ?? []).map((x) => x.name);
  const campaignNames = names.length ? names : [c.campaign?.name ?? ''].filter(Boolean);
  const worldId = c.campaign?.worldId ?? c.campaign?.world?.id ?? '';
  const table = tables.value.find((tb) => tb.id === c.campaign?.id)
    ?? tables.value.find((tb) => (c.campaigns ?? []).some((x) => x.id === tb.id));
  const img = c.mediaFileId ?? c.tokenMediaFileId ?? null;
  const badges = [
    ...(c.isLore ? [{ label: t('character.page.loreBadge'), icon: 'mdi-book-open-variant' }] : []),
    ...(campaignNames.length > 1 ? [{ label: t('character.page.sharedBadge'), icon: 'mdi-link-variant' }] : []),
  ];
  return {
    id: c.id,
    dto: c,
    name: c.name,
    type: c.type?.name ?? '',
    initial: initialOf(c.name),
    color: myColorIn(c.campaign?.id),
    portraitUrl: img ? mediaUrl(img, true) : null,
    caption: campaignNames.join(' · '),
    badges,
    worldId,
    worldName: worldId ? (c.campaign?.world?.name ?? t('character.page.unknownWorld')) : t('character.page.noWorldGroup'),
    ambiance: table?.ambiance ?? DEFAULT_WORLD_AMBIANCE,
    coverUrl: table?.coverId ? mediaUrl(table.coverId) : null,
    updatedAt: c.updatedAt ?? '',
  };
}

/** Most recently updated first. */
const views = computed(() => characterStore.ownedCharacters.map(toView).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));

// --- Filters: one pill per world, a search on name, type, world, campaigns --------
const world = ref<string>('all');
const search = ref<string | null>('');
const matching = computed(() => {
  const q = fold((search.value ?? '').trim());
  return q ? views.value.filter((c) => fold(`${c.name} ${c.type} ${c.worldName} ${c.caption}`).includes(q)) : views.value;
});
const filters = computed(() => {
  const worlds = new Map<string, { id: string; label: string; count: number }>();
  for (const c of views.value) {
    const key = c.worldId || 'none';
    if (!worlds.has(key)) worlds.set(key, { id: key, label: c.worldName, count: 0 });
  }
  for (const c of matching.value) worlds.get(c.worldId || 'none')!.count++;
  return [
    { id: 'all', label: t('character.page.all'), count: matching.value.length },
    ...[...worlds.values()].sort((a, b) => a.label.localeCompare(b.label)),
  ];
});
const shown = computed(() => (world.value === 'all' ? matching.value : matching.value.filter((c) => (c.worldId || 'none') === world.value)));

function pickWorld(id: string) {
  if (world.value === id) return;
  play('tick');
  world.value = id;
}

function clearFilters() {
  search.value = '';
  world.value = 'all';
}

// --- A character's page: ?open=<id> in the address (home links to it; Back closes it) --
const openId = computed(() => (typeof route.query.open === 'string' ? route.query.open : null));
const active = computed(() => (openId.value ? views.value.find((c) => c.id === openId.value) ?? null : null));

function openCharacter(id: string) {
  play('page');
  void router.push({ query: { ...route.query, open: id } });
}

/** Back to the list: the history step if the page was opened from it, else the address without ?open. */
function closeCharacter() {
  if (!openId.value) return;
  const back: unknown = window.history.state?.back;
  if (typeof back === 'string' && back.startsWith('/character') && !back.includes('open=')) {
    router.back();
    return;
  }
  const query = { ...route.query };
  delete query.open;
  void router.replace({ query });
}
</script>

<style scoped>
.create-hint { margin: 0 0 0 auto; display: inline-flex; align-items: center; gap: 8px; font-size: 0.75rem; color: var(--ink-muted); }
.chars-state { display: flex; justify-content: center; padding: 64px 0; }
.chars-grid {
  list-style: none; margin: 0; padding: 0;
  display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 24px;
}
.char-in { animation: chars-in 0.5s var(--ease-out) backwards; animation-delay: calc(var(--i) * 40ms); }
@keyframes chars-in { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }

@media (max-width: 760px) {
  .chars-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
  .create-hint { margin-left: 0; }
}
</style>
