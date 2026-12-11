<template>
  <q-page ref="pageEl" class="home">
    <header class="topbar">
      <i18n-t :keypath="isNight ? 'home.helloNight' : 'home.helloDay'" tag="p" class="hello" scope="global">
        <template #name><span>{{ userName }}</span></template>
      </i18n-t>
      <HomeSearch class="topbar-search" :entries="searchEntries" @pick="onSearchPick" />
      <q-btn unelevated no-caps color="primary" icon="mdi-plus" class="create" :label="t('home.create')">
        <q-menu anchor="bottom right" self="top right" :offset="[0, 8]">
          <q-list style="min-width: 200px">
            <q-item v-close-popup clickable @click="newCampaign">
              <q-item-section avatar><q-icon name="mdi-map-plus" color="primary" /></q-item-section>
              <q-item-section>{{ t('home.createMenuCampaign') }}</q-item-section>
            </q-item>
            <q-item v-close-popup clickable @click="newWorld">
              <q-item-section avatar><q-icon name="mdi-earth-plus" color="primary" /></q-item-section>
              <q-item-section>{{ t('home.createMenuWorld') }}</q-item-section>
            </q-item>
          </q-list>
        </q-menu>
      </q-btn>
    </header>

    <HomeThreshold v-if="showThreshold" :name="userName" @enter="stageRef?.approach()" @done="showThreshold = false" />

    <HomeStage
      ref="stageRef"
      :table="table"
      :reel="reel"
      :is-first="isFirst"
      :party="party"
      :has-world="worldStore.ownedWorlds.length > 0"
      @select="selectTable"
      @play="playTable"
      @world="(id) => router.push({ name: 'worldDetail', params: { id } })"
      @settings="openSettings"
      @new-campaign="newCampaign"
      @new-world="newWorld"
    />

    <div class="below">
      <div class="cols">
        <HomeTables class="reveal" :tables="tables" @new-campaign="newCampaign" />
        <div class="aside reveal">
          <HomeHeroes :heroes="heroes" />
          <HomeJoin />
        </div>
      </div>
      <HomeWorlds class="reveal" :worlds="worlds" @new-world="newWorld" />
    </div>

    <div class="opening" :class="{ 'opening--show': !!opening }" role="status" aria-live="polite">
      <template v-if="opening">
        <q-icon name="mdi-dice-d20" size="28px" class="d20" />{{ t('home.stage.opening', { name: opening }) }}
      </template>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch, type ComponentPublicInstance } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { Dialog } from 'quasar';
import { CampaignStore } from 'src/stores/campaign';
import { WorldStore } from 'src/stores/world';
import { CharacterStore } from 'src/stores/character';
import session from 'src/plugin/localStorage';
import dialog from 'src/plugin/dialog';
import notify from 'src/plugin/notify';
import { mediaUrl } from 'src/utils/mediaUrl';
import type { CharacterDto } from 'src/interfaces/api/world/characterDto';
import type { AmbianceKey } from 'src/ambiances/catalog';
import { useAmbianceSound } from 'src/ambiances/useAmbianceSound';
import { useReducedMotion } from 'src/composables/useReducedMotion';
import CampaignForm from 'src/components/form/campaign/CampaignForm.vue';
import WorldForm from 'src/components/form/world/WorldForm.vue';
import CampaignSettingsDialog from 'src/components/campaign/CampaignSettingsDialog.vue';
import HomeStage, { type PartyMember } from 'src/components/home/HomeStage.vue';
import HomeTables from 'src/components/home/HomeTables.vue';
import HomeHeroes from 'src/components/home/HomeHeroes.vue';
import HomeJoin from 'src/components/home/HomeJoin.vue';
import HomeWorlds, { type HomeWorld } from 'src/components/home/HomeWorlds.vue';
import HomeSearch, { type SearchEntry } from 'src/components/home/HomeSearch.vue';
import HomeThreshold from 'src/components/home/HomeThreshold.vue';
import { useThreshold } from 'src/composables/useThreshold';
import { initialOf, toHomeTable, type HomeTable } from 'src/components/home/homeModel';

const { t } = useI18n();
const router = useRouter();
const campaignStore = CampaignStore();
const worldStore = WorldStore();
const characterStore = CharacterStore();
const { setAmbiance, play } = useAmbianceSound();
const { reduced } = useReducedMotion();

const REEL_MAX = 6;
const DEFAULT_AMBIANCE: AmbianceKey = 'sanctuaire';

// Worlds and campaigns are loaded at boot; the user's characters are not.
onMounted(() => { void characterStore.fetchAll(); });

const user = session.getUser();
const userId = user?.id ?? null;
const userName = user?.pseudo ?? t('home.defaultName');
const hour = new Date().getHours();
const isNight = hour < 6 || hour >= 18;

/** Most recently updated first (no "last played" date exists). */
const byUpdated = <T extends { updatedAt?: string | null | undefined }>(items: T[]): T[] =>
  [...items].sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''));

// --- Tables --------------------------------------------------------------
const tables = computed<HomeTable[]>(() => byUpdated([
  ...campaignStore.ownedCampaigns.map((c) => toHomeTable(c, true, userId)),
  ...campaignStore.sharedCampaigns.map((c) => toHomeTable(c, false, userId)),
].filter((x): x is HomeTable => !!x)));

const selectedId = ref<string | null>(null);
const table = computed(() => tables.value.find((tb) => tb.id === selectedId.value) ?? tables.value[0] ?? null);
const isFirst = computed(() => !!table.value && table.value.id === tables.value[0]?.id);

/** The reel: the latest tables, and the one on stage even when it is older. */
const reel = computed(() => {
  const top = tables.value.slice(0, REEL_MAX);
  const on = table.value;
  if (on && !top.some((tb) => tb.id === on.id)) top.splice(top.length - 1, 1, on);
  return top;
});

// --- Entry screen: once per session, or when asked again from the sound panel.
const { seen, replays, takeArrival } = useThreshold();
const showThreshold = ref(!seen());
watch(replays, () => { if (!seen()) showThreshold.value = true; });
const stageRef = ref<InstanceType<typeof HomeStage> | null>(null);
// Just signed in through the door: the stage comes forward as after the entry screen.
onMounted(() => { if (takeArrival()) stageRef.value?.approach(); });

function selectTable(id: string) {
  if (id === table.value?.id) return;
  play('whoosh');
  selectedId.value = id;
}

// The page plays the ambiance of the table on stage, and stops it when left.
watch(() => table.value?.ambiance ?? DEFAULT_AMBIANCE, (key) => setAmbiance(key), { immediate: true });
onBeforeUnmount(() => setAmbiance(null));

// --- The party of the table on stage (its players' characters) -----------
const charactersByTable = ref<Record<string, CharacterDto[]>>({});
watch(() => table.value?.id, async (id) => {
  if (!id || charactersByTable.value[id]) return;
  try {
    const list = await characterStore.listByCampaign(id);
    charactersByTable.value = { ...charactersByTable.value, [id]: list };
  } catch {
    // The party is a bonus: without it the stage stays as it is.
  }
}, { immediate: true });

const party = computed<PartyMember[]>(() => {
  const tb = table.value;
  const list = tb ? charactersByTable.value[tb.id] : null;
  if (!tb || !list) return [];
  const players = new Map(tb.players.map((p) => [p.id, p]));
  return list
    .filter((c) => c.owner?.id && players.has(c.owner.id))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((c) => {
      const p = players.get(c.owner!.id!)!;
      const img = c.mediaFileId ?? c.tokenMediaFileId;
      return {
        id: c.id,
        name: c.name,
        initial: initialOf(c.name),
        color: p.color,
        portraitUrl: img ? mediaUrl(img, true) : null,
        playedBy: p.pseudo,
        mine: c.owner?.id === userId,
      };
    });
});

// --- Heroes, worlds -------------------------------------------------------
const heroes = computed(() => byUpdated(characterStore.ownedCharacters));

const worlds = computed<HomeWorld[]>(() => byUpdated([
  ...worldStore.ownedWorlds.map((w) => ({ w, owned: true, updatedAt: w.updatedAt })),
  ...worldStore.sharedWorlds.map((w) => ({ w, owned: false, updatedAt: w.updatedAt })),
]).filter((x) => !!x.w.id).map(({ w, owned }) => {
  const own = tables.value.filter((tb) => tb.worldId === w.id);
  return {
    id: w.id!,
    name: w.name ?? '',
    description: (w.description ?? '').trim(),
    owned,
    coverId: w.cover?.id ?? null,
    ambiance: own[0]?.ambiance ?? DEFAULT_AMBIANCE,
    campaigns: own.length,
    lore: w.loreCount ?? 0,
    events: w.eventCount ?? 0,
  };
}));

// --- Search ---------------------------------------------------------------
const searchEntries = computed<SearchEntry[]>(() => [
  ...tables.value.map((tb) => ({ kind: 'campaign' as const, id: tb.id, label: tb.name, caption: [t('home.search.campaign'), tb.worldName].filter(Boolean).join(' · '), icon: 'mdi-map' })),
  ...worlds.value.map((w) => ({ kind: 'world' as const, id: w.id, label: w.name, caption: t('home.search.world'), icon: 'mdi-earth' })),
  ...heroes.value.map((c) => ({ kind: 'character' as const, id: c.id, label: c.name, caption: [t('home.search.character'), c.campaign?.name].filter(Boolean).join(' · '), icon: 'mdi-account' })),
]);

const pageEl = ref<ComponentPublicInstance | null>(null);

function onSearchPick(e: SearchEntry) {
  if (e.kind === 'world') { void router.push({ name: 'worldDetail', params: { id: e.id } }); return; }
  if (e.kind === 'character') { void router.push({ name: 'character', query: { open: e.id } }); return; }
  // A table: it takes the stage.
  selectTable(e.id);
  window.scrollTo({ top: 0, behavior: reduced.value ? 'auto' : 'smooth' });
}

// --- Actions --------------------------------------------------------------
const opening = ref<string | null>(null);
let openTimer = 0;

/** "Resume": the dice roll, a word, then the table opens. */
function playTable(id: string) {
  if (opening.value) return;
  const tb = tables.value.find((x) => x.id === id);
  play('dice');
  opening.value = tb?.name ?? '';
  openTimer = window.setTimeout(() => { void router.push({ name: 'gameCampaign', params: { id } }); }, reduced.value ? 0 : 650);
}
onBeforeUnmount(() => clearTimeout(openTimer));

async function openSettings(id: string) {
  play('tick');
  // The dialog reads the campaign from the store (as in the game).
  await campaignStore.fetch(id);
  if (campaignStore.currentCampaignId !== id) return;
  // Closed in any way: the list is read again (the ambiance, the status may have changed).
  Dialog.create({ component: CampaignSettingsDialog, componentProps: { campaignId: id } })
    .onDismiss(() => { void campaignStore.fetchAll(); });
}

/** A campaign lives in a world: without one, the world comes first. */
function newCampaign() {
  play('tick');
  if (!worldStore.ownedWorlds.length) {
    notify.warningNotify(t('campaign.page.noWorldHint'));
    newWorld();
    return;
  }
  dialog.showDialogComponent(CampaignForm, () => campaignStore.fetchAll());
}

function newWorld() {
  play('tick');
  dialog.showDialogComponent(WorldForm, () => worldStore.fetchAll());
}

// --- Sections appear as they scroll into view ------------------------------
let io: IntersectionObserver | null = null;
onMounted(() => {
  const root = pageEl.value?.$el as HTMLElement | undefined;
  const items = root ? [...root.querySelectorAll<HTMLElement>('.reveal')] : [];
  if (reduced.value || typeof IntersectionObserver === 'undefined') {
    items.forEach((n) => n.classList.add('in'));
    return;
  }
  io = new IntersectionObserver((entries) => entries.forEach((en) => {
    if (en.isIntersecting) { en.target.classList.add('in'); io?.unobserve(en.target); }
  }), { threshold: 0.15 });
  items.forEach((n) => io!.observe(n));
});
onBeforeUnmount(() => io?.disconnect());
</script>

<style scoped>
.home { position: relative; min-height: 100vh; background: var(--night-0); }

.topbar {
  position: absolute; z-index: 10; left: 0; right: 0; top: 0;
  display: flex; align-items: center; gap: 16px; padding: 24px 48px;
}
.hello { font-family: var(--font-display); font-size: 1.25rem; margin: 0; color: var(--ink); text-shadow: 0 2px 8px rgba(0, 0, 0, 0.6); }
.hello span { color: var(--gold); }
.topbar-search { margin-left: auto; }
.create { min-height: 44px; }

.below { padding: 48px 48px 64px; display: flex; flex-direction: column; gap: 64px; }
.cols { display: grid; grid-template-columns: minmax(0, 1fr) 360px; gap: 48px; align-items: start; }
.aside { display: flex; flex-direction: column; gap: 40px; }

.reveal { opacity: 0; transform: translateY(32px); transition: opacity 0.9s var(--ease-out), transform 0.9s var(--ease-out); }
.reveal.in { opacity: 1; transform: none; }

.opening {
  position: fixed; z-index: 45; left: 50%; top: 96px;
  transform: translate(-50%, -20px); opacity: 0; pointer-events: none;
  transition: opacity 0.3s, transform 0.3s var(--ease-out);
  background: rgba(10, 22, 48, 0.96); border: 1px solid var(--line); border-radius: 8px;
  padding: 16px 24px; font-family: var(--font-display); font-size: 1rem; color: var(--ink);
  display: flex; align-items: center; gap: 16px; box-shadow: 0 16px 48px rgba(0, 0, 0, 0.6);
}
.opening--show { opacity: 1; transform: translate(-50%, 0); }
.opening .d20 { color: var(--gold); animation: home-roll 0.9s var(--ease-out); }
@keyframes home-roll { from { transform: rotate(-540deg) scale(0.4); } to { transform: none; } }

@media (max-width: 1200px) {
  .cols { grid-template-columns: 1fr; }
}
@media (max-width: 760px) {
  .topbar { padding: 16px; }
  .topbar-search { display: none; }
  .create { margin-left: auto; }
  .below { padding: 32px 16px 96px; gap: 48px; }
}
</style>
