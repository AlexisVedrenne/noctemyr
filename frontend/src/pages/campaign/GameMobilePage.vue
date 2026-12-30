<template>
  <q-page class="companion-page seuil-game">
    <!-- Top: back, the table and where it is, back to the map -->
    <header class="cmp-top">
      <button type="button" class="sg-btn" :aria-label="t('game.toolbar.back')" @click="goBack">
        <q-icon name="mdi-arrow-left" size="22px" />
      </button>
      <div class="cmp-where">
        <div class="cmp-campaign">{{ campaign.currentCampaign?.name ?? '' }}</div>
        <div v-if="location" class="cmp-location">
          <q-icon name="mdi-map-marker-outline" size="13px" />
          {{ location }}
        </div>
      </div>
      <!-- GM: the campaign status, changed from the table (pause…) -->
      <button
        v-if="loadState === 'ready' && isMJ"
        type="button"
        class="cmp-status"
        :aria-label="t('game.toolbar.status', { status: campaignStatusLabel })"
      >
        <span class="sg-chip" :class="`sg-chip--${campaignStatus}`"><span class="dot" />{{ campaignStatusLabel }}</span>
        <q-menu class="sg-pop" anchor="bottom right" self="top right" :offset="[0, 6]">
          <q-list style="min-width: 220px">
            <q-item
              v-for="s in STATUSES"
              :key="s.value"
              v-close-popup
              clickable
              :class="{ 'sg-current': campaignStatus === s.value }"
              style="min-height: 48px"
              @click="changeStatus(s.value)"
            >
              <q-item-section avatar><q-icon :name="s.icon" size="20px" /></q-item-section>
              <q-item-section>{{ t(s.label) }}</q-item-section>
            </q-item>
          </q-list>
        </q-menu>
      </button>
      <span
        class="cmp-conn"
        :class="`cmp-conn--${realtime.status.value}`"
        role="img"
        :aria-label="t(`game.companion.connection.${realtime.status.value}`)"
      />
      <button type="button" class="sg-btn" :aria-label="t('game.companion.viewMap')" @click="openMap">
        <q-icon name="mdi-map-outline" size="22px" />
      </button>
    </header>

    <GameConnectionBanner v-if="loadState === 'ready'" />

    <div v-if="loadState === 'loading'" class="cmp-loading" role="status" :aria-label="t('game.companion.loading')">
      <q-spinner color="primary" size="40px" />
    </div>
    <GameLoadState
      v-else-if="loadState === 'error' || loadState === 'forbidden'"
      :state="loadState"
      :isMJ="isMJ"
      :message="loadError"
      :retrying="false"
      @retry="retryLoad"
      @back="goBack"
    />
    <template v-else>
      <CompanionGm v-if="isMJ" v-model:tab="gmTab" :currentUserId="currentUserId" :chatUnread="chatToasts.length" />
      <CompanionPlayer v-else v-model:tab="tab" :currentUserId="currentUserId" :chatUnread="chatToasts.length" />
    </template>

    <!-- Campaign paused by the GM -->
    <Transition name="sg-banner">
      <div v-if="loadState === 'ready' && !isMJ && campaignStatus === 'Paused'" class="cmp-pause" role="alert">
        <q-icon name="mdi-pause-circle-outline" size="44px" />
        <p class="cmp-pause-title">{{ t('game.overlay.pausedTitle') }}</p>
        <p class="cmp-pause-sub">{{ t('game.overlay.pausedSub') }}</p>
      </div>
    </Transition>
  </q-page>
</template>

<script setup lang="ts">
import { computed, ref, watch, onMounted, onBeforeUnmount } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import axios from 'axios';
import 'src/css/seuil-game.css';
import { GameStore } from 'src/stores/game';
import { CampaignStore } from 'src/stores/campaign';
import { MapStore } from 'src/stores/map';
import { TokenStore } from 'src/stores/token';
import { CombatStore } from 'src/stores/combat';
import { ConditionStore } from 'src/stores/condition';
import { PlaylistStore } from 'src/stores/playlist';
import { realtime } from 'src/boot/realtime';
import session from 'src/plugin/localStorage';
import notify from 'src/plugin/notify';
import { apiErrorMessage } from 'src/plugin/apiError';
import { useGameView } from 'src/composables/game/useGameView';
import { fetchPlayerStageId, usePlayerStage } from 'src/composables/game/usePlayerStage';
import { useRealtimeCampaign } from 'src/composables/realtime/useRealtimeCampaign';
import { useRealtimeCombat } from 'src/composables/realtime/useRealtimeCombat';
import { useRealtimeJournal } from 'src/composables/realtime/useRealtimeJournal';
import { useRealtimeNotes } from 'src/composables/realtime/useRealtimeNotes';
import { useRealtimeQuickActions } from 'src/composables/realtime/useRealtimeQuickActions';
import { useRealtimeTokens } from 'src/composables/realtime/useRealtimeTokens';
import { useRealtimeStageUpdates } from 'src/composables/realtime/useRealtimeMapStages';
import { useGameRealtimeHandlers } from 'src/composables/realtime/useGameRealtimeHandlers';
import { useChatToasts } from 'src/composables/game/useChatToasts';
import { useGameAudio } from 'src/composables/audio/useGameAudio';
import { useCampaignStatus } from 'src/composables/game/useCampaignStatus';
import { useViewportFitCover } from 'src/composables/game/useViewportFitCover';
import { useWakeLock } from 'src/composables/game/useWakeLock';
import { useReducedMotion } from 'src/composables/ui/useReducedMotion';
import GameConnectionBanner from 'src/components/game/hud/GameConnectionBanner.vue';
import GameLoadState from 'src/components/game/hud/GameLoadState.vue';
import CompanionPlayer, { type CompanionTab } from 'src/components/companion/CompanionPlayer.vue';
import CompanionGm, { type CompanionGmTab } from 'src/components/companion/CompanionGm.vue';

/**
 * The game without the map ("companion"): phones and touch tablets open it, any device can
 * switch to it from the game page. Player view = `CompanionPlayer`, GM view = `CompanionGm`.
 */
const route = useRoute();
const router = useRouter();
const { t } = useI18n();

// A device that chose the map (or a computer) goes back to the game page.
const { wantsCompanion, choose } = useGameView();
if (!wantsCompanion.value) void router.replace({ name: 'gameCampaign', params: { id: route.params.id } });
function openMap() {
  choose('map');
  void router.replace({ name: 'gameCampaign', params: { id: route.params.id } });
}
function goBack() {
  void router.push({ name: 'campaign' });
}

const game = GameStore();
const campaign = CampaignStore();
const map = MapStore();
const tokenStore = TokenStore();
const combatStore = CombatStore();
const conditionStore = ConditionStore();
const playlistStore = PlaylistStore();

const currentUserId = computed(() => session.getUser()?.id ?? null);
const isMJ = computed(() => campaign.myRole === 'Owner' || campaign.myRole === 'GameMaster');
const loadState = ref<'loading' | 'ready' | 'error' | 'forbidden'>('loading');
const loadError = ref('');
const tab = ref<CompanionTab>('sheet');
const gmTab = ref<CompanionGmTab>('party');

const STATUSES = [
  { value: 'Preparation', label: 'campaign.card.statusPrep', icon: 'mdi-hammer-wrench' },
  { value: 'Active', label: 'campaign.card.statusActive', icon: 'mdi-play-circle-outline' },
  { value: 'Paused', label: 'campaign.card.statusPaused', icon: 'mdi-pause-circle-outline' },
  { value: 'Ended', label: 'campaign.card.statusEnded', icon: 'mdi-stop-circle-outline' },
] as const;

// Where the table is: map › level
const location = computed(() => {
  const m = map.maps.find((x) => x.id === map.currentMapId);
  const s = map.currentStage;
  if (!s) return '';
  return m && (m.stages?.length ?? 0) > 1 ? `${m.name} › ${s.name}` : (m?.name ?? s.name);
});

// Realtime: the same composables as the game page (order kept), no map layers.
const { campaignStatus, campaignStatusLabel, changeStatus } = useCampaignStatus({ isMJ: () => isMJ.value, isReady: () => loadState.value === 'ready' });
const { startStageAudio, resumePlaylist, stopAllAudio } = useGameAudio(() => isMJ.value);
useRealtimeTokens(() => map.currentStage?.id ?? null, tokenStore);
useRealtimeCampaign(() => campaign.currentCampaignId);
useRealtimeStageUpdates(() => map.currentStage?.id ?? null, map);
useRealtimeCombat(() => campaign.currentCampaignId);
useRealtimeJournal(() => campaign.currentCampaignId, () => isMJ.value);
useRealtimeNotes(() => campaign.currentCampaignId);
useRealtimeQuickActions(() => campaign.currentCampaignId);
useGameRealtimeHandlers(ref(null), () => {}, () => {}, () => {}, () => {});
// Chat: stored with the dice sound; the tab counts what arrived while hidden.
const chatOpen = computed(() => (isMJ.value ? gmTab.value : tab.value) === 'chat');
const { chatToasts } = useChatToasts(chatOpen);

const { restorePlayerStage, rememberPlayerStage } = usePlayerStage();

async function loadCampaign(id: string): Promise<boolean> {
  loadState.value = 'loading';
  try {
    await game.init(id);
    return true;
  } catch (error) {
    const status = axios.isAxiosError(error) ? error.response?.status : undefined;
    loadState.value = status === 403 || status === 404 ? 'forbidden' : 'error';
    loadError.value = apiErrorMessage(error);
    return false;
  }
}

async function enterGame(id: string) {
  if (!(await loadCampaign(id))) return;
  if (map.currentStage) startStageAudio(map.currentStage);
  void resumePlaylist(id);
  if (campaign.currentCampaignId) {
    await campaign.fetchMyRole(campaign.currentCampaignId);
    await combatStore.fetchActive(campaign.currentCampaignId);
  }
  if (!conditionStore.loaded) await conditionStore.fetchDefinitions();
  if (!isMJ.value) {
    await restorePlayerStage(id);
    rememberPlayerStage(id);
  }
  tab.value = 'sheet';
  gmTab.value = 'party';
  loadState.value = 'ready';
  try {
    await realtime.start();
  } catch (e) {
    console.warn('[Realtime] start failed', e);
  }
  // Tokens of the level shown (bosses, own token's sheet), then of every level it moves to.
  await loadStageTokens(map.currentStage?.id);
  watch(() => map.currentStage?.id, (stageId) => { void loadStageTokens(stageId); });
}

async function loadStageTokens(stageId: string | undefined) {
  if (!stageId) return;
  try { await tokenStore.fetchAllByStage(stageId); } catch { /* shown again after the next resync */ }
}

function retryLoad() {
  void enterGame(route.params.id as string);
}

// Back from a connection loss: reload what may have changed meanwhile.
watch(realtime.resyncs, async () => {
  const id = campaign.currentCampaignId;
  if (!id || loadState.value !== 'ready') return;
  const playerStageId = isMJ.value ? null : await fetchPlayerStageId(id);
  await game.resync(id, isMJ.value, playerStageId);
  await loadStageTokens(map.currentStage?.id);
  notify.infoNotify(t('game.connection.restored'));
});

// Edges of the phone (notch, rounded corners, home bar): the header and the tabs pad themselves.
useViewportFitCover();
// Screen kept on while the companion is open and in view (the browser drops it when hidden).
useWakeLock();
// "Reduced motion" (system or profile) → html.reduce-motion: the companion goes still.
useReducedMotion();

onMounted(() => {
  if (wantsCompanion.value) void enterGame(route.params.id as string);
});

onBeforeUnmount(() => {
  campaign.clearConnectedUsers();
  combatStore.reset();
  stopAllAudio();
  playlistStore.clear();
});
</script>

<style scoped lang="scss">
.companion-page {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100dvh;
  min-height: 0 !important;
  overflow: hidden;
  background: var(--night-0);
  color: var(--ink);
  padding-top: env(safe-area-inset-top, 0px);
}
.cmp-top {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 56px;
  padding: 6px 8px;
  padding-left: max(8px, env(safe-area-inset-left, 0px));
  padding-right: max(8px, env(safe-area-inset-right, 0px));
  flex-shrink: 0;
  background: var(--night-1);
  border-bottom: 1px solid var(--line);
  .sg-btn { width: 44px; height: 44px; }
}
.cmp-where { flex: 1; min-width: 0; }
.cmp-campaign {
  font-family: var(--font-display);
  font-size: 1.1rem;
  line-height: 1.15;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cmp-location {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 2px;
  font-family: var(--font-mono);
  font-size: 0.6875rem;
  color: var(--ink-muted);
  overflow: hidden;
  white-space: nowrap;
  .q-icon { color: var(--gold); }
}
.cmp-status {
  flex-shrink: 0;
  min-height: 44px;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
  &:focus-visible { outline: none; box-shadow: var(--sg-focus); border-radius: 6px; }
}
.cmp-conn {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
  background: var(--ok);
}
.cmp-conn--reconnecting { background: var(--warn); }
.cmp-conn--disconnected { background: var(--danger); }
.cmp-loading { flex: 1; display: grid; place-items: center; }
.cmp-pause {
  position: absolute;
  inset: 56px 0 0;
  z-index: 20;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 24px;
  text-align: center;
  background: rgba(4, 8, 15, 0.92);
  .q-icon { color: var(--gold); }
}
.cmp-pause-title { margin: 0; font-family: var(--font-display); font-size: 1.4rem; }
.cmp-pause-sub { margin: 0; color: var(--ink-muted); }
</style>
