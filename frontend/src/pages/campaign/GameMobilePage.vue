<template>
  <q-page class="mobile-page">
    <!-- Header -->
    <div class="mob-header">
      <q-btn flat round dense icon="mdi-arrow-left" color="primary" @click="goBack" />
      <div class="mob-title ellipsis">{{ campaign.currentCampaign?.name ?? '' }}</div>
      <q-chip v-if="isMJ" dense color="amber-8" text-color="dark" size="sm" label="MJ" class="mob-role-chip" />
      <q-chip v-else-if="campaignStatus === 'Active'" dense color="positive" text-color="dark" size="sm" label="En jeu" class="mob-role-chip" />
    </div>

    <!-- Loading -->
    <div v-if="loading" class="mob-loading">
      <q-spinner color="primary" size="40px" />
    </div>

    <!-- ══════════════ PLAYER VIEW ══════════════ -->
    <template v-else-if="!isMJ">
      <div v-if="isMyTurn" class="turn-banner">
        <q-icon name="mdi-crown" size="14px" />
        <span>C'est votre tour !</span>
      </div>

      <div class="mob-content">
        <!-- Fiche tab: CharacterSheetDialog plein écran -->
        <template v-if="activeTab === 'sheet'">
          <CharacterSheetDialog
            v-if="playerCharacter"
            :page="true"
            :character="playerCharacter"
            :is-m-j="false"
            :current-user-id="currentUserId"
            :campaign-characters="characterStore.getCharacters"
            :game-system-key="campaign.currentCampaign?.gameSystemKey ?? null"
            :campaign-id="campaign.currentCampaignId"
            :in-combat="combatStore.hasActiveSession"
            :target="null"
          />
          <div v-else class="mob-empty">
            <q-icon name="mdi-account-off-outline" size="52px" color="grey-7" />
            <div class="empty-label">Aucun personnage sur cette scène</div>
          </div>
        </template>

        <!-- Combat tab: tracker initiative lecture seule -->
        <div v-else-if="activeTab === 'combat'" class="mob-combat-player">
          <div v-if="!combatStore.hasActiveSession" class="mob-empty">
            <q-icon name="mdi-sword-cross" size="52px" color="grey-7" />
            <div class="empty-label">Aucun combat en cours</div>
          </div>
          <div v-else class="combat-list">
            <div
              v-for="p in combatStore.orderedParticipants"
              :key="p.id"
              :class="['combat-row', { 'combat-row--active': isActiveTurn(p) }]"
            >
              <div v-if="isActiveTurn(p)" class="active-dot" />
              <div class="combat-info">
                <div class="combat-name">{{ p.name }}</div>
                <div class="combat-init">Init. {{ p.initiative }}</div>
              </div>
              <div v-if="canSeeHp(p, false)" class="combat-hp-ro">
                <div class="hp-bar-track">
                  <div class="hp-bar-fill" :style="{ width: hpPercent(p) + '%' }" />
                </div>
                <div class="hp-label-sm">{{ p.currentHp }}/{{ p.maxHp }}</div>
              </div>
            </div>
          </div>
        </div>

        <!-- Chat tab -->
        <GameChatPanel v-else-if="activeTab === 'chat'" :is-m-j="false" class="mob-chat" />
      </div>

      <!-- Bottom nav joueur -->
      <div class="mob-nav">
        <button class="nav-btn" :class="{ active: activeTab === 'sheet' }" @click="activeTab = 'sheet'">
          <q-icon name="mdi-account-details" size="20px" />
          <span>Fiche</span>
        </button>
        <button class="nav-btn" :class="{ active: activeTab === 'combat' }" @click="activeTab = 'combat'">
          <q-icon name="mdi-sword-cross" size="20px" />
          <span>Combat</span>
        </button>
        <button class="nav-btn" :class="{ active: activeTab === 'chat' }" @click="activeTab = 'chat'">
          <q-icon name="mdi-chat" size="20px" />
          <span>Chat</span>
        </button>
      </div>
    </template>

    <!-- ══════════════ MJ VIEW ══════════════ -->
    <template v-else>
      <div class="mob-content">
        <!-- Combat tab MJ -->
        <div v-if="activeTab === 'combat'" class="mob-combat-mj">
          <div v-if="!combatStore.hasActiveSession" class="mob-empty">
            <q-icon name="mdi-sword-cross" size="52px" color="grey-7" />
            <div class="empty-label">Aucun combat en cours</div>
            <q-btn
              flat no-caps icon="mdi-play" label="Démarrer le combat"
              color="positive" class="q-mt-sm"
              @click="startCombat"
            />
          </div>
          <template v-else>
            <div class="combat-controls">
              <q-btn flat dense no-caps icon="mdi-skip-next" label="Tour suivant"
                color="amber-6" @click="nextTurn" />
              <q-btn flat dense no-caps icon="mdi-stop" label="Fin du combat"
                color="negative" @click="endCombat" />
            </div>
            <div class="combat-list">
              <div
                v-for="p in combatStore.orderedParticipants"
                :key="p.id"
                :class="['combat-row', { 'combat-row--active': isActiveTurn(p) }]"
              >
                <div v-if="isActiveTurn(p)" class="active-dot" />
                <div class="combat-info">
                  <div class="combat-name">{{ p.name }}</div>
                  <div class="combat-init">Init. {{ p.initiative }}</div>
                </div>
                <div class="combat-hp-mj">
                  <q-btn flat round dense size="xs" icon="remove" color="grey-5"
                    @click="adjustHp(p, -1)" :disable="p.currentHp <= 0" />
                  <div class="hp-stack">
                    <div class="hp-bar-track">
                      <div class="hp-bar-fill" :style="{ width: hpPercent(p) + '%' }" />
                    </div>
                    <div class="hp-label-sm">{{ p.currentHp }}/{{ p.maxHp }}</div>
                  </div>
                  <q-btn flat round dense size="xs" icon="add" color="grey-5"
                    @click="adjustHp(p, +1)" :disable="p.currentHp >= p.maxHp" />
                </div>
              </div>
            </div>
          </template>
        </div>

        <!-- Scènes tab MJ -->
        <div v-else-if="activeTab === 'scenes'" class="mob-scenes">
          <div v-for="m in map.maps" :key="m.id" class="scene-map-group">
            <div class="scene-map-name">{{ m.name }}</div>
            <div
              v-for="s in (m.stages ?? [])"
              :key="s.id"
              :class="['stage-row', { 'stage-row--active': s.id === map.activatedStageId }]"
              @click="activateStage(s.id)"
            >
              <q-icon name="mdi-layers" size="15px" color="primary" />
              <span class="stage-name">{{ s.name }}</span>
              <q-badge v-if="s.id === map.activatedStageId" color="positive" label="Actif" class="q-ml-auto" />
              <q-icon v-else name="mdi-play-circle-outline" size="16px" color="grey-6" class="q-ml-auto" />
            </div>
          </div>
          <div v-if="map.maps.length === 0" class="mob-empty">
            <q-icon name="mdi-map-outline" size="52px" color="grey-7" />
            <div class="empty-label">Aucune carte</div>
          </div>
        </div>

        <!-- Chat tab -->
        <GameChatPanel v-else-if="activeTab === 'chat'" :is-m-j="true" class="mob-chat" />
      </div>

      <!-- Bottom nav MJ -->
      <div class="mob-nav">
        <button class="nav-btn" :class="{ active: activeTab === 'combat' }" @click="activeTab = 'combat'">
          <q-icon name="mdi-sword-cross" size="20px" />
          <span>Combat</span>
        </button>
        <button class="nav-btn" :class="{ active: activeTab === 'scenes' }" @click="activeTab = 'scenes'">
          <q-icon name="mdi-map" size="20px" />
          <span>Scènes</span>
        </button>
        <button class="nav-btn" :class="{ active: activeTab === 'chat' }" @click="activeTab = 'chat'">
          <q-icon name="mdi-chat" size="20px" />
          <span>Chat</span>
        </button>
      </div>
    </template>
  </q-page>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useScreen } from 'src/composables/useScreen';
import { GameStore } from 'src/stores/game';
import { CampaignStore } from 'src/stores/campaign';
import { MapStore } from 'src/stores/map';
import { TokenStore } from 'src/stores/token';
import { CharacterStore } from 'src/stores/character';
import { CombatStore } from 'src/stores/combat';
import { ConditionStore } from 'src/stores/condition';
import { realtime } from 'src/boot/realtime';
import session from 'src/plugin/localStorage';
import { useRealtimeCampaign } from 'src/composables/useRealtimeCampaign';
import { useRealtimeCombat } from 'src/composables/useRealtimeCombat';
import { useGameRealtimeHandlers } from 'src/composables/useGameRealtimeHandlers';
import type { CombatParticipantDto } from 'src/interfaces/api/combat/combatParticipantDto';
import CharacterSheetDialog from 'src/components/game/CharacterSheetDialog.vue';
import GameChatPanel from 'src/components/game/GameChatPanel.vue';
import type { ChatMessageDto } from 'src/interfaces/api/world/chatMessageDto';
import { ChatStore } from 'src/stores/chat';
import notify from 'src/plugin/notify';
import { apiErrorMessage } from 'src/plugin/apiError';
import { useCombatRules } from 'src/composables/useCombatRules';

const route = useRoute();
const router = useRouter();
const { isMobile } = useScreen();

// Desktop → redirige vers la page de jeu normale
if (!isMobile.value) {
  void router.replace({ name: 'gameCampaign', params: { id: route.params.id } });
}
watch(isMobile, (val) => {
  if (!val) void router.replace({ name: 'gameCampaign', params: { id: route.params.id } });
});

// Stores
const game = GameStore();
const campaign = CampaignStore();
const map = MapStore();
const tokenStore = TokenStore();
const characterStore = CharacterStore();
// Player view: HP follow the campaign setting (hidden = own characters only), like the desktop page.
const { canSeeHp } = useCombatRules();
const combatStore = CombatStore();
const conditionStore = ConditionStore();
const chatStore = ChatStore();

// State
const loading = ref(true);
const activeTab = ref<string>('sheet');

// Identity
const currentUserId = computed(() => session.getUser()?.id ?? null);
const isMJ = computed(() => campaign.myRole === 'Owner' || campaign.myRole === 'GameMaster');
const campaignStatus = computed(() => campaign.currentCampaign?.status ?? 'Preparation');

// Player character: owned token on current stage
const tokens = computed(() => tokenStore.getTokensByStage(map.currentStage?.id));
const playerCharacter = computed(() => {
  if (isMJ.value) return null;
  const token = tokens.value.find((t) => t.character?.owner?.id === currentUserId.value);
  return token?.character ?? null;
});

// Combat
function isActiveTurn(p: CombatParticipantDto): boolean {
  return combatStore.activeParticipant?.id === p.id;
}
function hpPercent(p: CombatParticipantDto): number {
  return Math.max(0, Math.min(100, (p.currentHp / Math.max(p.maxHp, 1)) * 100));
}
const isMyTurn = computed(() => {
  if (!combatStore.hasActiveSession) return false;
  const active = combatStore.activeParticipant;
  if (!active) return false;
  const token = tokens.value.find((t) => t.id === active.tokenId);
  return token?.character?.owner?.id === currentUserId.value;
});

// MJ: combat actions
async function startCombat() {
  const cid = campaign.currentCampaignId;
  if (!cid) return;
  await combatStore.startSession(cid, map.currentStage?.id);
}
async function endCombat() {
  const cid = campaign.currentCampaignId;
  if (!cid || !combatStore.session) return;
  await combatStore.endSession(cid, combatStore.session.id);
}
async function nextTurn() {
  const cid = campaign.currentCampaignId;
  if (!cid || !combatStore.session) return;
  await combatStore.advanceTurn(cid, combatStore.session.id);
}
async function adjustHp(p: CombatParticipantDto, delta: number) {
  const cid = campaign.currentCampaignId;
  if (!cid || !combatStore.session) return;
  const newHp = Math.max(0, Math.min(p.maxHp, p.currentHp + delta));
  await combatStore.updateParticipant(cid, combatStore.session.id, p.id, { currentHp: newHp });
}

// MJ: scenes
async function activateStage(stageId: string) {
  await map.activateStageForAll(stageId);
}

// Navigation
function goBack() {
  void router.push({ name: 'campaign' });
}

// Default tab based on role
watch(isMJ, (val) => {
  activeTab.value = val ? 'combat' : 'sheet';
}, { immediate: false });

// Refresh tokens on stage change
watch(() => map.currentStage?.id, async (stageId) => {
  if (stageId) await tokenStore.fetchAllByStage(stageId);
});

// Realtime handlers (no-ops pour les callbacks visuels non utilisés en mobile)
useRealtimeCampaign(() => campaign.currentCampaignId);
useRealtimeCombat(() => campaign.currentCampaignId);
const noOpRef = ref(null);
useGameRealtimeHandlers(
  noOpRef,
  () => { /* ping: no-op */ },
  () => { /* ruler: no-op */ },
  () => { /* drawing: no-op */ },
  () => { /* speaking: no-op */ },
);

// Chat realtime
function onChatMessage(campaignId: string, msg: ChatMessageDto) {
  if (campaignId !== campaign.currentCampaignId) return;
  chatStore.addMessage(msg);
}

onMounted(async () => {
  const id = route.params.id as string;
  try {
    await game.init(id);
  } catch (error) {
    notify.errorNotify(apiErrorMessage(error));
    return;
  }
  if (campaign.currentCampaignId) {
    await campaign.fetchMyRole(campaign.currentCampaignId);
    await combatStore.fetchActive(campaign.currentCampaignId);
  }
  if (!conditionStore.loaded) await conditionStore.fetchDefinitions();
  try { await realtime.start(); } catch { /* */ }
  const stageId = map.currentStage?.id;
  if (stageId) await tokenStore.fetchAllByStage(stageId);

  // Registered after awaits: no active scope, so unsubscribe by hand on unmount.
  offChat = realtime.setHandlers({ onMessageCreated: onChatMessage });

  activeTab.value = isMJ.value ? 'combat' : 'sheet';
  loading.value = false;
});

let offChat: (() => void) | null = null;
onBeforeUnmount(() => {
  offChat?.();
  combatStore.reset();
});
</script>

<style scoped lang="scss">
.mobile-page {
  display: flex;
  flex-direction: column;
  height: 100dvh;
  background: var(--color-bg-base, #0a0818);
  overflow: hidden;
}

/* ─── Header ─────────────────────────────────────── */
.mob-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 12px;
  height: 52px;
  flex-shrink: 0;
  background: rgba(13, 9, 30, 0.95);
  border-bottom: 1px solid rgba(99, 102, 241, 0.15);
}

.mob-title {
  flex: 1;
  font-family: 'Gloock', serif;
  font-size: 1rem;
  color: #EEF2FF;
  min-width: 0;
}

.mob-role-chip {
  flex-shrink: 0;
  font-weight: 700;
  font-size: 0.65rem;
}

/* ─── Loading ─────────────────────────────────────── */
.mob-loading {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* ─── Turn banner ─────────────────────────────────── */
.turn-banner {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 16px;
  background: rgba(251, 191, 36, 0.12);
  border-bottom: 1px solid rgba(251, 191, 36, 0.30);
  color: #FBBF24;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  flex-shrink: 0;
}

/* ─── Content area ────────────────────────────────── */
.mob-content {
  flex: 1;
  min-height: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  background: #0a0818;
}

/* ─── Empty state ─────────────────────────────────── */
.mob-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 24px;
}

.empty-label {
  font-family: 'Inter', sans-serif;
  font-size: 14px;
  color: rgba(165, 180, 252, 0.45);
  text-align: center;
}

/* ─── Chat ────────────────────────────────────────── */
.mob-chat {
  flex: 1;
  min-height: 0;
  overflow: hidden;
  height: 100%;
  display: flex;
  flex-direction: column;
}

/* ─── Combat list (shared) ────────────────────────── */
.mob-combat-player,
.mob-combat-mj {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.combat-controls {
  display: flex;
  gap: 8px;
  padding-bottom: 12px;
  border-bottom: 1px solid rgba(99, 102, 241, 0.12);
  margin-bottom: 4px;
}

.combat-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.combat-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  background: rgba(99, 102, 241, 0.06);
  border: 1px solid rgba(99, 102, 241, 0.12);
  border-radius: 10px;
  position: relative;
  transition: background 150ms, border-color 150ms;

  &--active {
    background: rgba(251, 191, 36, 0.10);
    border-color: rgba(251, 191, 36, 0.30);
  }
}

.active-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #FBBF24;
  flex-shrink: 0;
  box-shadow: 0 0 6px #FBBF2488;
}

.combat-info {
  flex: 1;
  min-width: 0;
}

.combat-name {
  font-size: 0.85rem;
  font-weight: 600;
  color: #EEF2FF;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.combat-init {
  font-size: 0.65rem;
  color: rgba(165, 180, 252, 0.50);
  margin-top: 1px;
}

/* ─── HP (read-only) ──────────────────────────────── */
.combat-hp-ro {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 3px;
  min-width: 60px;
}

/* ─── HP (MJ editable) ────────────────────────────── */
.combat-hp-mj {
  display: flex;
  align-items: center;
  gap: 4px;
}

.hp-stack {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  min-width: 52px;
}

.hp-bar-track {
  width: 100%;
  height: 4px;
  background: rgba(165, 180, 252, 0.12);
  border-radius: 2px;
  overflow: hidden;
}

.hp-bar-fill {
  height: 100%;
  border-radius: 2px;
  background: linear-gradient(90deg, #22c55e, #4ade80);
  transition: width 250ms ease;
}

.hp-label-sm {
  font-size: 0.6rem;
  color: rgba(165, 180, 252, 0.55);
  white-space: nowrap;
}

/* ─── Scenes ──────────────────────────────────────── */
.mob-scenes {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}


.scene-map-name {
  font-family: 'Gloock', serif;
  font-size: 0.85rem;
  color: rgba(165, 180, 252, 0.60);
  text-transform: uppercase;
  letter-spacing: 0.08em;
  margin-bottom: 8px;
  padding: 0 4px;
}

.stage-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  background: rgba(99, 102, 241, 0.06);
  border: 1px solid rgba(99, 102, 241, 0.10);
  border-radius: 10px;
  margin-bottom: 6px;
  cursor: pointer;
  transition: background 150ms, border-color 150ms;

  &:hover {
    background: rgba(99, 102, 241, 0.12);
    border-color: rgba(99, 102, 241, 0.22);
  }

  &--active {
    background: rgba(34, 197, 94, 0.08);
    border-color: rgba(34, 197, 94, 0.25);
    cursor: default;
  }
}

.stage-name {
  flex: 1;
  font-size: 0.85rem;
  color: #EEF2FF;
}

/* ─── Bottom nav ──────────────────────────────────── */
.mob-nav {
  display: flex;
  flex-shrink: 0;
  height: 56px;
  background: rgba(13, 9, 30, 0.97);
  border-top: 1px solid rgba(99, 102, 241, 0.15);
  padding-bottom: env(safe-area-inset-bottom, 0px);
}

.nav-btn {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  background: none;
  border: none;
  cursor: pointer;
  color: rgba(165, 180, 252, 0.40);
  font-family: 'Inter', sans-serif;
  font-size: 0.6rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  transition: color 150ms;
  -webkit-tap-highlight-color: transparent;

  &.active {
    color: #FBBF24;
  }

  &:hover:not(.active) {
    color: rgba(165, 180, 252, 0.70);
  }
}

/* ─── Misc ────────────────────────────────────────── */
.ellipsis {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
