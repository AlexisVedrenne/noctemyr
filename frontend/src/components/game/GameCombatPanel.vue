<template>
  <div class="combat-panel">
    <!-- Header -->
    <div class="panel-header">
      <q-icon name="mdi-sword-cross" color="primary" size="18px" />
      <div class="panel-title">
        <span v-if="combatStore.hasActiveSession">
          {{ $t('game.combatPanel.roundTitle', { round: combatStore.session?.roundNumber ?? 1 }) }}
        </span>
        <span v-else>{{ $t('game.combatPanel.title') }}</span>
      </div>
      <template v-if="isMJ && combatStore.hasActiveSession">
        <q-btn
          v-if="stageId"
          dense flat round size="sm"
          icon="group_add" color="primary"
          :aria-label="$t('game.combatPanel.tooltipAddParticipants')"
          @click="batchDialogOpen = true"
        >
          <q-tooltip>{{ $t('game.combatPanel.tooltipAddParticipants') }}</q-tooltip>
        </q-btn>
        <q-btn
          dense flat round size="sm"
          icon="skip_next" color="amber-4"
          :aria-label="$t('game.combatPanel.tooltipNextTurn')"
          :loading="combatStore.loading"
          @click="onNextTurn"
        >
          <q-tooltip>{{ $t('game.combatPanel.tooltipNextTurn') }}</q-tooltip>
        </q-btn>
        <q-btn
          dense flat round size="sm"
          icon="stop_circle" color="red-4"
          :aria-label="$t('game.combatPanel.tooltipEndCombat')"
          :loading="combatStore.loading"
          @click="onEndCombat"
        >
          <q-tooltip>{{ $t('game.combatPanel.tooltipEndCombat') }}</q-tooltip>
        </q-btn>
      </template>
      <q-btn
        v-else-if="isMJ && !combatStore.hasActiveSession"
        dense no-caps unelevated
        icon="mdi-sword" :label="$t('game.combatPanel.startBtn')"
        size="sm"
        :loading="combatStore.loading"
        class="btn-start"
        @click="onStartCombat"
      />
    </div>

    <!-- Empty state -->
    <div v-if="!combatStore.hasActiveSession" class="empty-state">
      <q-icon name="mdi-sword-cross" size="44px" class="empty-icon" />
      <div class="empty-text">{{ $t('game.combatPanel.emptyText') }}</div>
      <q-btn
        v-if="isMJ"
        no-caps unelevated
        icon="mdi-sword" :label="$t('game.combatPanel.startCombatBtn')"
        :loading="combatStore.loading"
        class="btn-create-first"
        @click="onStartCombat"
      />
    </div>

    <!-- Active combat -->
    <template v-else>
      <!-- Join strip — visible when a token is selected and not yet in combat -->
      <div v-if="selectedToken && !tokenAlreadyJoined" class="join-strip">
        <q-avatar size="34px" :color="avatarColor(selectedToken.character.name)">
          <img
            v-if="selectedToken.character.mediaFileId"
            :src="mediaUrl(selectedToken.character.mediaFileId, true)"
          />
          <span v-else class="avatar-letter-sm">{{ selectedToken.character.name.charAt(0).toUpperCase() }}</span>
        </q-avatar>
        <span class="col join-strip-name ellipsis">{{ selectedTokenName }}</span>
        <q-btn
          dense no-caps unelevated size="sm"
          icon="mdi-dice-d20" :label="$t('game.combatPanel.joinBtn')"
          class="btn-join"
          @click="joinDialogOpen = true"
        />
      </div>

      <!-- Already joined badge -->
      <div v-else-if="selectedToken && tokenAlreadyJoined" class="joined-badge">
        <q-icon name="mdi-check-circle-outline" color="green-4" size="14px" />
        <span class="joined-text">{{ $t('game.combatPanel.alreadyJoined', { name: selectedTokenName }) }}</span>
      </div>

      <!-- Grouped damage / heal on the ticked participants -->
      <div v-if="selectedParticipants.length > 0" class="selection-bar">
        <span class="selection-count">{{ $t('game.combatPanel.hp.selected', { count: selectedParticipants.length }) }}</span>
        <q-btn
          no-caps unelevated dense icon="mdi-heart-pulse" class="selection-btn"
          :label="$t('game.combatPanel.hp.groupBtn')"
          @click="openHpDialogForSelection"
        />
        <q-btn flat round dense size="sm" icon="mdi-close" color="blue-grey-4" :aria-label="$t('game.combatPanel.hp.clearSelection')" @click="selectedIds = []">
          <q-tooltip>{{ $t('game.combatPanel.hp.clearSelection') }}</q-tooltip>
        </q-btn>
      </div>

      <!-- Participants list -->
      <div class="participants-list">
        <div
          v-if="combatStore.orderedParticipants.length === 0"
          class="no-participants"
        >
          {{ $t('game.combatPanel.noParticipants') }}
        </div>

        <CombatParticipantRow
          v-for="(p, index) in combatStore.orderedParticipants"
          :key="p.id"
          :participant="p"
          :active="index === currentTurnIndex"
          :is-m-j="isMJ"
          :show-hp="showHpToPlayers"
          :selected="selectedIds.includes(p.id)"
          :draggable="isMJ"
          :class="{
            'row-dragging': dragId === p.id,
            'drop-before': dropTarget?.index === index && dropTarget.before,
            'drop-after': dropTarget?.index === index && !dropTarget.before,
          }"
          @edit-hp="openHpDialog"
          @toggle-select="toggleSelect"
          @dragstart="onDragStart($event, p.id)"
          @dragover="onDragOver($event, index)"
          @dragleave="onDragLeave(index)"
          @drop="onDrop"
          @dragend="onDragEnd"
        />
      </div>

    </template>

    <CombatBatchDialog v-model="batchDialogOpen" :stage-id="stageId" />

    <CombatJoinDialog v-model="joinDialogOpen" :token="selectedToken" />

    <CombatHpDialog v-model="hpDialogOpen" :participants="hpTargets" :is-m-j="isMJ" @applied="onHpApplied" />

  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { CombatStore } from 'src/stores/combat';
import { CampaignStore } from 'src/stores/campaign';
import { TokenStore } from 'src/stores/token';
import type { CombatParticipantDto } from 'src/interfaces/api/combat/combatParticipantDto';
import dialog from 'src/plugin/dialog';
import { mediaUrl } from 'src/utils/mediaUrl';
import { avatarColor } from 'src/utils/avatarColor';
import { tokenLabel } from 'src/utils/tokenLabel';
import CombatParticipantRow from './combat/CombatParticipantRow.vue';
import CombatBatchDialog from './combat/CombatBatchDialog.vue';
import CombatJoinDialog from './combat/CombatJoinDialog.vue';
import CombatHpDialog from './combat/CombatHpDialog.vue';

const props = defineProps<{ isMJ: boolean; stageId: string | null }>();

const { t: $t } = useI18n();

const combatStore = CombatStore();
const campaignStore = CampaignStore();
const tokenStore = TokenStore();

const showHpToPlayers = computed(() => {
  const s = campaignStore.currentCampaign?.settingsJson;
  if (!s) return true;
  try { return JSON.parse(s)?.combat?.showHpToPlayers ?? true; } catch { return true; }
});

// Selected token from map
const selectedToken = computed(() => {
  const { stageId, tokenId } = tokenStore.selected;
  if (!stageId || !tokenId) return null;
  return tokenStore.getTokensByStage(stageId).find((t) => t.id === tokenId) ?? null;
});

// "Gobelin 2": same name as on the map and in the participants list.
const selectedTokenName = computed(() => (selectedToken.value
  ? tokenLabel(selectedToken.value, tokenStore.getTokensByStage(selectedToken.value.stageId))
  : ''));

const tokenAlreadyJoined = computed(() => {
  if (!selectedToken.value || !combatStore.session) return false;
  return combatStore.session.participants.some((p) => p.tokenId === selectedToken.value!.id);
});

const currentTurnIndex = computed(() => combatStore.session?.currentTurnIndex ?? 0);

const batchDialogOpen = ref(false);
const joinDialogOpen = ref(false);
const hpDialogOpen = ref(false);
const hpTargets = ref<CombatParticipantDto[]>([]);
const hpFromSelection = ref(false);

function openHpDialog(p: CombatParticipantDto) {
  hpTargets.value = [p];
  hpFromSelection.value = false;
  hpDialogOpen.value = true;
}

// Ticked participants (a removed participant drops out of the selection).
const selectedIds = ref<string[]>([]);
const selectedParticipants = computed(() =>
  combatStore.orderedParticipants.filter((p) => selectedIds.value.includes(p.id)),
);

function toggleSelect(id: string) {
  selectedIds.value = selectedIds.value.includes(id)
    ? selectedIds.value.filter((x) => x !== id)
    : [...selectedIds.value, id];
}

function openHpDialogForSelection() {
  hpTargets.value = selectedParticipants.value;
  hpFromSelection.value = true;
  hpDialogOpen.value = true;
}

function onHpApplied() {
  if (hpFromSelection.value) selectedIds.value = [];
}

// Turn order by drag & drop (MJ). Changes the order only, never the initiative.
const dragId = ref<string | null>(null);
const dropTarget = ref<{ index: number; before: boolean } | null>(null);

function onDragStart(e: DragEvent, id: string) {
  if (!props.isMJ) return;
  dragId.value = id;
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', id);
  }
}

function onDragOver(e: DragEvent, index: number) {
  if (!dragId.value) return;
  e.preventDefault();
  const el = e.currentTarget as HTMLElement;
  const rect = el.getBoundingClientRect();
  dropTarget.value = { index, before: e.clientY < rect.top + rect.height / 2 };
}

function onDragLeave(index: number) {
  if (dropTarget.value?.index === index) dropTarget.value = null;
}

async function onDrop(e: DragEvent) {
  e.preventDefault();
  const id = dragId.value;
  const target = dropTarget.value;
  onDragEnd();
  if (!id || !target || !campaignStore.currentCampaignId || !combatStore.session) return;

  const ids = combatStore.orderedParticipants.map((p) => p.id);
  const from = ids.indexOf(id);
  let to = target.before ? target.index : target.index + 1;
  if (from < to) to--;
  if (from === to) return;
  ids.splice(from, 1);
  ids.splice(to, 0, id);
  await combatStore.reorderParticipants(campaignStore.currentCampaignId, combatStore.session.id, ids);
}

function onDragEnd() {
  dragId.value = null;
  dropTarget.value = null;
}

// Combat actions (MJ)
// The fight takes place on the GM's level: in automatic initiative, the players' tokens there join at once.
async function onStartCombat() {
  if (!campaignStore.currentCampaignId) return;
  await combatStore.startSession(campaignStore.currentCampaignId, props.stageId ?? undefined);
}

function onEndCombat() {
  if (!campaignStore.currentCampaignId || !combatStore.session) return;
  dialog.showDialog(
    $t('game.combatPanel.endDialog.title'),
    $t('game.combatPanel.endDialog.msg'),
    $t('game.combatPanel.endDialog.confirmBtn'),
    async () => {
      await combatStore.endSession(campaignStore.currentCampaignId!, combatStore.session!.id);
    },
    $t('game.combatPanel.endDialog.loadingMsg'),
  );
}

async function onNextTurn() {
  if (!campaignStore.currentCampaignId || !combatStore.session) return;
  await combatStore.advanceTurn(campaignStore.currentCampaignId, combatStore.session.id);
}
</script>

<style scoped lang="scss">
/* ── Panel ───────────────────────────────────────────────── */
.combat-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: rgba(15, 14, 26, 0.85);
}

.panel-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 14px 10px;
  border-bottom: 1px solid rgba(99, 102, 241, 0.14);
  flex-shrink: 0;
}

.panel-title {
  flex: 1;
  font-size: 13px;
  font-weight: 600;
  color: #EEF2FF;
  letter-spacing: 0.01em;
}

.btn-start {
  background: rgba(99, 102, 241, 0.15) !important;
  color: #818CF8 !important;
  border: 1px solid rgba(99, 102, 241, 0.30) !important;
  border-radius: 6px !important;
  font-size: 11px !important;
}

/* ── Empty state ────────────────────────────────────────── */
.empty-state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 32px;
  gap: 10px;
}

.empty-icon { color: rgba(99, 102, 241, 0.30); }

.empty-text {
  font-size: 13px;
  color: rgba(165, 180, 252, 0.40);
}

.btn-create-first {
  background: rgba(99, 102, 241, 0.15) !important;
  color: #818CF8 !important;
  border: 1px solid rgba(99, 102, 241, 0.30) !important;
  border-radius: 8px !important;
  font-size: 12px !important;
  padding: 6px 14px !important;
  margin-top: 4px;
}

/* ── Join strip ─────────────────────────────────────────── */
.join-strip {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: rgba(99, 102, 241, 0.06);
  border-bottom: 1px solid rgba(99, 102, 241, 0.14);
}

.join-strip-name {
  font-size: 12px;
  color: #EEF2FF;
}

.btn-join {
  background: rgba(99, 102, 241, 0.18) !important;
  color: #818CF8 !important;
  border: 1px solid rgba(99, 102, 241, 0.30) !important;
  border-radius: 6px !important;
  font-size: 11px !important;
}

.joined-badge {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  background: rgba(52, 211, 153, 0.06);
  border-bottom: 1px solid rgba(52, 211, 153, 0.14);
}

.joined-text {
  font-size: 11px;
  color: rgba(52, 211, 153, 0.80);
}

/* ── Participants list ──────────────────────────────────── */
.selection-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-bottom: 1px solid rgba(99, 102, 241, 0.15);
  background: rgba(99, 102, 241, 0.06);
}

.selection-count {
  flex: 1;
  font-size: 12px;
  color: #C7D2FE;
}

.selection-btn {
  background: rgba(99, 102, 241, 0.22);
  color: #E0E7FF;
  border-radius: 8px;
  padding: 0 10px;
}

.participants-list {
  flex: 1;
  overflow-y: auto;
  padding: 4px 0;

  .row-dragging { opacity: 0.4; }
  .drop-before { box-shadow: inset 0 2px 0 rgba(165, 180, 252, 0.8); }
  .drop-after { box-shadow: inset 0 -2px 0 rgba(165, 180, 252, 0.8); }

  &::-webkit-scrollbar { width: 3px; }
  &::-webkit-scrollbar-track { background: transparent; }
  &::-webkit-scrollbar-thumb { background: rgba(99, 102, 241, 0.25); border-radius: 2px; }
}

.no-participants {
  font-size: 12px;
  color: rgba(165, 180, 252, 0.35);
  text-align: center;
  padding: 24px 16px;
}

.avatar-letter-sm {
  font-size: 0.82rem;
  font-weight: 700;
  color: #f0e4d2;
}

.ellipsis {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
