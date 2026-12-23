<template>
  <div class="cp">
    <!-- No fight -->
    <div v-if="!fight" class="cp-empty">
      <q-icon name="mdi-sword-cross" size="40px" class="cp-empty-icon" aria-hidden="true" />
      <p class="cp-empty-title">{{ t('game.combatPanel.emptyTitle') }}</p>
      <p class="cp-empty-text">{{ isMJ ? t('game.combatPanel.emptyGm') : t('game.combatPanel.emptyPlayer') }}</p>
      <button v-if="isMJ" type="button" class="cp-gold" :disabled="combatStore.loading" @click="onStartCombat">
        <q-icon name="mdi-sword" size="18px" />{{ t('game.combatPanel.startCombatBtn') }}
      </button>
    </div>

    <template v-else>
      <!-- Round, whose turn, next turn -->
      <header class="cp-head">
        <div class="cp-round">
          <span class="cp-kicker">{{ t('game.initiative.round') }}</span>
          <b>{{ fight.roundNumber }}</b>
        </div>
        <div class="cp-now">
          <span class="cp-kicker">{{ t('game.combatPanel.turnOf') }}</span>
          <span class="cp-now-name">{{ activeParticipant?.name ?? '—' }}</span>
        </div>
        <button
          v-if="isMJ || myTurn"
          type="button" class="cp-gold" :disabled="combatStore.loading"
          @click="onNextTurn"
        >
          <q-icon :name="isMJ ? 'mdi-skip-next' : 'mdi-check'" size="18px" />
          {{ isMJ ? t('game.combatPanel.tooltipNextTurn') : t('game.initiative.endTurn') }}
        </button>
      </header>

      <!-- GM tools: one menu, the narrow panel never cuts a button -->
      <div v-if="isMJ" class="cp-tools">
        <button type="button" class="cp-tool cp-actions" :disabled="combatStore.loading" aria-haspopup="menu">
          <q-icon name="mdi-dots-vertical" size="16px" />{{ t('game.combatPanel.actionsBtn') }}
          <q-icon name="mdi-chevron-down" size="16px" class="cp-actions-caret" />
          <q-menu class="sg-pop" anchor="bottom left" self="top left" :offset="[0, 4]">
            <q-list dense style="min-width: 220px">
              <q-item v-close-popup clickable :disable="!stageId" @click="batchDialogOpen = true">
                <q-item-section avatar><q-icon name="mdi-account-multiple-plus-outline" size="16px" /></q-item-section>
                <q-item-section>{{ t('game.combatPanel.tooltipAddParticipants') }}</q-item-section>
              </q-item>
              <q-item v-if="reward" v-close-popup clickable @click="openReward(combatStore.orderedParticipants)">
                <q-item-section avatar><q-icon :name="reward.icon" size="16px" /></q-item-section>
                <q-item-section>{{ reward.label[localeKey] }}</q-item-section>
              </q-item>
              <q-separator />
              <q-item v-close-popup clickable class="sg-danger" @click="onEndCombat">
                <q-item-section avatar><q-icon name="mdi-stop-circle-outline" size="16px" /></q-item-section>
                <q-item-section>{{ t('game.combatPanel.tooltipEndCombat') }}</q-item-section>
              </q-item>
            </q-list>
          </q-menu>
        </button>
      </div>

      <!-- Join: the selected token is not in the fight yet (GM: any token, player: their own) -->
      <div v-if="selectedToken && canJoin && !tokenAlreadyJoined" class="cp-join">
        <CombatPortrait :character="selectedToken.character" :name="selectedToken.character.name" :size="32" />
        <span class="cp-join-name">{{ selectedTokenName }}</span>
        <button type="button" class="cp-join-btn" @click="joinDialogOpen = true">
          <q-icon name="mdi-dice-d20" size="16px" />{{ t('game.combatPanel.joinBtn') }}
        </button>
      </div>
      <div v-else-if="selectedToken && tokenAlreadyJoined" class="cp-joined">
        <q-icon name="mdi-check-circle-outline" size="14px" />
        <span>{{ t('game.combatPanel.alreadyJoined', { name: selectedTokenName }) }}</span>
      </div>

      <!-- Grouped damage / heal on the ticked participants -->
      <Transition name="sg-rise">
        <div v-if="selectedParticipants.length > 0" class="cp-selection">
          <span class="cp-selection-count">{{ t('game.combatPanel.hp.selected', { count: selectedParticipants.length }) }}</span>
          <button type="button" class="cp-tool" @click="openHpDialogForSelection">
            <q-icon name="mdi-heart-pulse" size="16px" />{{ t('game.combatPanel.hp.groupBtn') }}
          </button>
          <button type="button" class="cp-icon" :aria-label="t('game.combatPanel.hp.clearSelection')" @click="selectedIds = []">
            <q-icon name="mdi-close" size="16px" />
            <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ t('game.combatPanel.hp.clearSelection') }}</q-tooltip>
          </button>
        </div>
      </Transition>

      <!-- Turn order -->
      <p v-if="combatStore.orderedParticipants.length === 0" class="cp-none">{{ t('game.combatPanel.noParticipants') }}</p>
      <ol v-else class="cp-list" :aria-label="t('game.initiative.label')">
        <CombatParticipantRow
          v-for="(p, index) in combatStore.orderedParticipants"
          :key="p.id"
          :participant="p"
          :active="index === currentTurnIndex"
          :is-m-j="isMJ"
          :selected="selectedIds.includes(p.id)"
          :draggable="isMJ"
          :class="{
            'row-dragging': dragId === p.id,
            'drop-before': dropTarget?.index === index && dropTarget.before,
            'drop-after': dropTarget?.index === index && !dropTarget.before,
          }"
          @edit-hp="openHpDialog"
          @toggle-select="toggleSelect"
          @focus="emit('focus', $event)"
          @dragstart="onDragStart($event, p.id)"
          @dragover="onDragOver($event, index)"
          @dragleave="onDragLeave(index)"
          @drop="onDrop"
          @dragend="onDragEnd"
        />
      </ol>
      <p v-if="isMJ && combatStore.orderedParticipants.length > 1" class="cp-hint">{{ t('game.combatPanel.dragHint') }}</p>
    </template>

    <CombatBatchDialog v-model="batchDialogOpen" :stage-id="stageId" />

    <CombatJoinDialog v-model="joinDialogOpen" :token="selectedToken" />

    <CombatHpDialog v-model="hpDialogOpen" :participants="hpTargets" :is-m-j="isMJ" @applied="onHpApplied" />
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQuasar } from 'quasar';
import { gameSystemRegistry } from 'src/game-systems/core/GameSystemRegistry';
import { CombatStore } from 'src/stores/combat';
import { CampaignStore } from 'src/stores/campaign';
import { TokenStore } from 'src/stores/token';
import { CharacterStore } from 'src/stores/character';
import type { CombatParticipantDto } from 'src/interfaces/api/combat/combatParticipantDto';
import localSession from 'src/plugin/localStorage';
import { tokenLabel } from 'src/utils/tokenLabel';
import { useSeuilConfirm } from 'src/composables/useSeuilConfirm';
import CombatParticipantRow from './combat/CombatParticipantRow.vue';
import CombatPortrait from './combat/CombatPortrait.vue';
import CombatBatchDialog from './combat/CombatBatchDialog.vue';
import CombatJoinDialog from './combat/CombatJoinDialog.vue';
import CombatHpDialog from './combat/CombatHpDialog.vue';

const props = defineProps<{ isMJ: boolean; stageId: string | null }>();
/** `focus`: centre the map on a fighter's token (same as the initiative strip). */
const emit = defineEmits<{ focus: [tokenId: string] }>();

const { t, locale } = useI18n();
const $q = useQuasar();

const combatStore = CombatStore();
const campaignStore = CampaignStore();
const tokenStore = TokenStore();
const characterStore = CharacterStore();
const { confirm } = useSeuilConfirm();

const currentUserId = localSession.getUser()?.id ?? null;
const fight = computed(() => (combatStore.hasActiveSession ? combatStore.session : null));
const activeParticipant = computed(() => combatStore.activeParticipant);
const currentTurnIndex = computed(() => combatStore.session?.currentTurnIndex ?? 0);

// A player ends the turn of their own character (the server checks it too).
const myTurn = computed(() => {
  const a = activeParticipant.value;
  if (!a?.characterId || !currentUserId) return false;
  return characterStore.getCharacters.find((c) => c.id === a.characterId)?.owner?.id === currentUserId;
});

// Selected token from map
const selectedToken = computed(() => {
  const { stageId, tokenId } = tokenStore.selected;
  if (!stageId || !tokenId) return null;
  return tokenStore.getTokensByStage(stageId).find((x) => x.id === tokenId) ?? null;
});

// "Gobelin 2": same name as on the map and in the participants list.
const selectedTokenName = computed(() => (selectedToken.value
  ? tokenLabel(selectedToken.value, tokenStore.getTokensByStage(selectedToken.value.stageId))
  : ''));

// The server lets a player bring only their own characters in.
const canJoin = computed(() => props.isMJ
  || (!!currentUserId && selectedToken.value?.character?.owner?.id === currentUserId));

const tokenAlreadyJoined = computed(() => {
  if (!selectedToken.value || !combatStore.session) return false;
  return combatStore.session.participants.some((p) => p.tokenId === selectedToken.value!.id);
});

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

// Rewards of the campaign's game system (5E: Award XP), GM only.
const reward = computed(() => {
  const key = campaignStore.currentCampaign?.gameSystemKey;
  return (props.isMJ && key && gameSystemRegistry.get(key)?.combatReward) || null;
});
const localeKey = computed(() => (locale.value === 'en' ? 'en' : 'fr'));
function openReward(participants: readonly CombatParticipantDto[]) {
  const campaignId = campaignStore.currentCampaignId;
  if (!campaignId || !reward.value) return;
  $q.dialog({ component: reward.value.dialog, componentProps: { campaignId, participants: [...participants] } });
}

// Combat actions (MJ)
// The fight takes place on the GM's level: in automatic initiative, the players' tokens there join at once.
async function onStartCombat() {
  if (!campaignStore.currentCampaignId) return;
  await combatStore.startSession(campaignStore.currentCampaignId, props.stageId ?? undefined);
}

async function onEndCombat() {
  if (!campaignStore.currentCampaignId || !combatStore.session) return;
  const ok = await confirm({
    title: t('game.combatPanel.endDialog.title'),
    message: t('game.combatPanel.endDialog.msg'),
    confirmLabel: t('game.combatPanel.endDialog.confirmBtn'),
    icon: 'mdi-stop-circle-outline',
    danger: true,
  });
  if (!ok || !campaignStore.currentCampaignId || !combatStore.session) return;
  // Read before the end: the participants go with the session.
  const fighters = [...combatStore.orderedParticipants];
  await combatStore.endSession(campaignStore.currentCampaignId, combatStore.session.id);
  if (!combatStore.hasActiveSession && reward.value?.offerAtEnd?.(fighters)) openReward(fighters);
}

// GM: next turn; player: ends their own turn.
async function onNextTurn() {
  if (!campaignStore.currentCampaignId || !combatStore.session) return;
  await combatStore.advanceTurn(campaignStore.currentCampaignId, combatStore.session.id);
}

</script>

<style scoped>
.cp {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  color: var(--ink);
}

/* Shared buttons */
.cp-gold {
  height: 36px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 12px;
  border: 0;
  border-radius: 4px;
  background: var(--gold);
  color: #111827;
  font-family: var(--font-display);
  font-size: 0.95rem;
  white-space: nowrap;
  box-shadow: 0 3px 0 var(--gold-line);
  cursor: pointer;
  transition: background 0.12s, transform 80ms var(--sg-ease);
}
.cp-gold:hover:not(:disabled) { background: var(--gold-hover); }
.cp-gold:active:not(:disabled) { transform: translateY(2px); box-shadow: 0 1px 0 var(--gold-line); }
.cp-gold:disabled { opacity: 0.6; cursor: default; }
.cp-tool {
  height: 30px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 10px;
  border: 1px solid var(--line-soft);
  border-radius: 4px;
  background: var(--night-0);
  color: var(--ink-muted);
  font: inherit;
  font-size: 0.75rem;
  white-space: nowrap;
  cursor: pointer;
  transition: color 0.12s, border-color 0.12s, transform 80ms var(--sg-ease);
}
.cp-tool:hover:not(:disabled) { color: var(--gold); border-color: var(--line); }
.cp-tool:active:not(:disabled) { transform: scale(0.97); }
.cp-tool:disabled { opacity: 0.45; cursor: default; }
.cp-actions-caret { margin-left: 2px; opacity: 0.7; }
.cp-icon {
  width: 30px;
  height: 30px;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: none;
  color: var(--ink-muted);
  cursor: pointer;
}
.cp-icon:hover { color: var(--ink); background: var(--night-0); }
.cp-gold:focus-visible, .cp-tool:focus-visible, .cp-icon:focus-visible, .cp-join-btn:focus-visible { outline: none; box-shadow: var(--sg-focus); }

/* Empty */
.cp-empty { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; padding: 32px 24px; text-align: center; }
.cp-empty-icon { color: var(--gold-line); opacity: 0.7; }
.cp-empty-title { margin: 4px 0 0; font-family: var(--font-display); font-size: 1.25rem; color: var(--ink); }
.cp-empty-text { margin: 0 0 8px; max-width: 280px; font-size: 0.75rem; line-height: 1.5; color: var(--ink-muted); }

/* Head */
.cp-head { display: flex; align-items: center; gap: 12px; padding: 12px 12px 10px 14px; flex-shrink: 0; }
.cp-kicker { display: block; font-size: 0.625rem; letter-spacing: 0.14em; text-transform: uppercase; color: var(--ink-muted); }
.cp-round { flex-shrink: 0; text-align: center; line-height: 1.1; padding-right: 12px; border-right: 1px solid var(--line-soft); }
.cp-round b { font-family: var(--font-display); font-weight: 400; font-size: 1.6rem; color: var(--gold); font-variant-numeric: tabular-nums; }
.cp-now { flex: 1; min-width: 0; line-height: 1.25; }
.cp-now-name { display: block; font-family: var(--font-display); font-size: 1.1rem; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

.cp-tools { display: flex; gap: 6px; padding: 0 12px 10px; border-bottom: 1px solid var(--line-soft); flex-shrink: 0; }

/* Join */
.cp-join {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 10px 12px 0;
  padding: 8px 8px 8px 10px;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: rgba(253, 200, 0, 0.05);
  flex-shrink: 0;
}
.cp-join-name { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cp-join-btn {
  height: 30px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0 10px;
  border: 1px solid var(--gold-line);
  border-radius: 4px;
  background: none;
  color: var(--gold);
  font-family: var(--font-display);
  font-size: 0.875rem;
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.12s;
}
.cp-join-btn:hover { background: rgba(253, 200, 0, 0.12); }
.cp-joined { display: flex; align-items: center; gap: 6px; margin: 10px 12px 0; font-size: 0.75rem; color: var(--ok); flex-shrink: 0; }

/* Selection */
.cp-selection { display: flex; align-items: center; gap: 6px; margin: 10px 12px 0; padding: 6px 6px 6px 10px; border-radius: 6px; background: var(--night-2); flex-shrink: 0; }
.cp-selection-count { flex: 1; font-size: 0.75rem; color: var(--ink); }

/* List */
.cp-list { flex: 1; min-height: 0; overflow-y: auto; list-style: none; margin: 10px 0 0; padding: 0; border-top: 1px solid var(--line-soft); }
.cp-list .row-dragging { opacity: 0.4; }
.cp-list .drop-before { box-shadow: inset 0 2px 0 var(--gold); }
.cp-list .drop-after { box-shadow: inset 0 -2px 0 var(--gold); }
.cp-none { margin: 0; padding: 28px 20px; text-align: center; font-size: 0.75rem; line-height: 1.5; color: var(--ink-muted); }
.cp-hint { margin: 0; padding: 8px 12px; font-size: 0.6875rem; color: var(--ink-muted); border-top: 1px solid var(--line-soft); flex-shrink: 0; }
</style>
