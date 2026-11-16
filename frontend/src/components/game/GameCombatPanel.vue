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
          @click="openBatchDialog"
        >
          <q-tooltip>{{ $t('game.combatPanel.tooltipAddParticipants') }}</q-tooltip>
        </q-btn>
        <q-btn
          dense flat round size="sm"
          icon="skip_next" color="amber-4"
          :loading="combatStore.loading"
          @click="onNextTurn"
        >
          <q-tooltip>{{ $t('game.combatPanel.tooltipNextTurn') }}</q-tooltip>
        </q-btn>
        <q-btn
          dense flat round size="sm"
          icon="stop_circle" color="red-4"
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
        <span class="col join-strip-name ellipsis">{{ selectedToken.character.name }}</span>
        <q-btn
          dense no-caps unelevated size="sm"
          icon="mdi-dice-d20" :label="$t('game.combatPanel.joinBtn')"
          class="btn-join"
          @click="openJoinDialog"
        />
      </div>

      <!-- Already joined badge -->
      <div v-else-if="selectedToken && tokenAlreadyJoined" class="joined-badge">
        <q-icon name="mdi-check-circle-outline" color="green-4" size="14px" />
        <span class="joined-text">{{ $t('game.combatPanel.alreadyJoined', { name: selectedToken.character.name }) }}</span>
      </div>

      <!-- Participants list -->
      <div class="participants-list">
        <div
          v-if="combatStore.orderedParticipants.length === 0"
          class="no-participants"
        >
          {{ $t('game.combatPanel.noParticipants') }}
        </div>

        <div
          v-for="(p, index) in combatStore.orderedParticipants"
          :key="p.id"
          class="participant-row"
          :class="{ 'participant-row--active': index === currentTurnIndex }"
        >
          <!-- Turn indicator -->
          <div class="turn-col">
            <q-icon
              v-if="index === currentTurnIndex"
              name="mdi-crown" color="amber-4" size="13px"
            />
          </div>

          <!-- Portrait -->
          <q-avatar size="34px" :color="avatarColor(p.name)" class="portrait-col">
            <img
              v-if="p.characterId && getCharacterImage(p.characterId)"
              :src="getCharacterImage(p.characterId) ?? undefined"
            />
            <span v-else class="avatar-letter-sm">{{ p.name.charAt(0).toUpperCase() }}</span>
          </q-avatar>

          <!-- Name -->
          <div class="info-col col">
            <div class="participant-name">{{ p.name }}</div>
          </div>

          <!-- Initiative badge -->
          <div class="init-badge" :class="{ 'init-badge--active': index === currentTurnIndex }">
            <q-icon name="mdi-dice-d20" size="10px" />
            <span class="init-val">{{ p.initiative }}</span>
          </div>

          <!-- HP -->
          <div v-if="isMJ || showHpToPlayers" class="hp-col" @click.stop>
            <div class="hp-bar-track">
              <div class="hp-bar-fill" :style="hpBarStyle(p)" />
            </div>
            <div
              v-if="participantHp(p).max > 0"
              class="hp-text row items-center justify-center q-gutter-xs no-wrap"
            >
              <q-btn v-if="isMJ" flat round dense size="xs" icon="remove" color="red-4"
                @click="applyHpDelta(p, -1)" :disable="participantHp(p).current <= 0" />
              <span class="hp-val" :class="isMJ ? 'cursor-pointer' : ''" @click="isMJ && openHpDialog(p)">{{ participantHp(p).current }}/{{ participantHp(p).max }}</span>
              <q-btn v-if="isMJ" flat round dense size="xs" icon="add" color="green-4"
                @click="applyHpDelta(p, +1)" :disable="participantHp(p).current >= participantHp(p).max" />
            </div>
            <div v-else class="hp-text text-center hp-val" :class="isMJ ? 'cursor-pointer' : ''" @click="isMJ && openHpDialog(p)">—</div>
          </div>

          <!-- Target button -->
          <q-btn
            flat round dense size="xs"
            :icon="combatStore.targetParticipantId === p.id ? 'mdi-target' : 'mdi-target-variant'"
            :color="combatStore.targetParticipantId === p.id ? 'red-4' : 'blue-grey-6'"
            @click.stop="combatStore.setTarget(combatStore.targetParticipantId === p.id ? null : p.id)"
          >
            <q-tooltip>{{ combatStore.targetParticipantId === p.id ? $t('game.combatPanel.tooltipUntarget') : $t('game.combatPanel.tooltipTarget') }}</q-tooltip>
          </q-btn>

          <!-- MJ controls -->
          <div v-if="isMJ" class="mj-col">
            <q-btn flat round dense size="xs" icon="mdi-close" color="blue-grey-5" @click.stop="onRemoveParticipant(p.id)">
              <q-tooltip>{{ $t('game.combatPanel.tooltipRemove') }}</q-tooltip>
            </q-btn>
          </div>
        </div>
      </div>
    </template>

    <!-- ── Batch Add Dialog ─────────────────────────────── -->
    <q-dialog v-model="batchDialogOpen" persistent>
      <div class="combat-dialog combat-dialog--batch">
        <div class="header-bar" />

        <div class="dialog-header">
          <div class="header-icon">
            <q-icon name="mdi-account-multiple-plus-outline" size="15px" />
          </div>
          <div class="header-title">{{ $t('game.combatPanel.batch.title') }}</div>
          <q-btn flat round dense icon="mdi-close" color="white" size="sm" @click="batchDialogOpen = false" />
        </div>

        <div class="dialog-body">
          <div v-if="batchItems.length === 0" class="no-participants text-center">
            {{ $t('game.combatPanel.batch.allJoined') }}
          </div>
          <template v-else>
            <div class="batch-select-all">
              <q-checkbox
                dense dark
                :model-value="batchAllSelected"
                :indeterminate="batchSomeSelected && !batchAllSelected"
                @update:model-value="toggleBatchAll"
                :label="$t('game.combatPanel.batch.selectAll')"
                color="primary"
                class="text-caption"
              />
            </div>
            <q-separator dark style="border-color: rgba(167,139,250,0.12); margin-bottom:6px" />

            <div class="batch-list">
              <div
                v-for="item in batchItems"
                :key="item.token.id"
                class="batch-row"
                :class="{ 'batch-row--selected': item.selected }"
                @click="item.selected = !item.selected"
              >
                <q-checkbox dense dark v-model="item.selected" color="primary" @click.stop />

                <q-avatar size="30px" :color="avatarColor(item.token.character.name)">
                  <img
                    v-if="item.token.character.mediaFileId"
                    :src="mediaUrl(item.token.character.mediaFileId, true)"
                  />
                  <span v-else class="avatar-letter-sm">{{ item.token.character.name.charAt(0).toUpperCase() }}</span>
                </q-avatar>

                <span class="col batch-name ellipsis">{{ item.token.character.name }}</span>

                <div class="init-badge" :class="{ 'init-badge--active': item.selected }">
                  <q-icon name="mdi-dice-d20" size="10px" />
                  <span class="init-val">{{ item.initiative }}</span>
                </div>
                <q-btn
                  flat round dense size="xs"
                  icon="mdi-dice-multiple-outline" color="blue-grey-5"
                  @click.stop="rerollInitiative(item)"
                >
                  <q-tooltip>{{ $t('game.combatPanel.batch.tooltipReroll') }}</q-tooltip>
                </q-btn>
              </div>
            </div>
          </template>
        </div>

        <div class="dialog-footer">
          <button class="btn-cancel" @click="batchDialogOpen = false">{{ $t('common.cancel') }}</button>
          <q-btn
            v-if="batchItems.length > 0"
            :label="$t('game.combatPanel.batch.addBtn', { count: batchSelectedCount })"
            icon="mdi-plus"
            no-caps
            class="btn-submit"
            :disable="batchSelectedCount === 0 || batchLoading"
            :loading="batchLoading"
            @click="onBatchJoin"
          />
        </div>
      </div>
    </q-dialog>

    <!-- ── Join Dialog ──────────────────────────────────── -->
    <q-dialog v-model="joinDialogOpen" persistent>
      <div class="combat-dialog combat-dialog--join">
        <div class="header-bar" />

        <div class="dialog-header">
          <div class="header-icon">
            <q-icon name="mdi-sword-cross" size="14px" />
          </div>
          <div class="header-title">{{ $t('game.combatPanel.join.title') }}</div>
          <q-btn flat round dense icon="mdi-close" color="white" size="sm" @click="joinDialogOpen = false" />
        </div>

        <div class="dialog-body dialog-body--centered">
          <div class="row items-center justify-center q-gutter-sm">
            <q-avatar size="48px" :color="selectedToken ? avatarColor(selectedToken.character.name) : 'grey-8'">
              <img
                v-if="selectedToken?.character.mediaFileId"
                :src="mediaUrl(selectedToken.character.mediaFileId, true)"
              />
              <span v-else class="avatar-letter">{{ selectedToken?.character.name.charAt(0).toUpperCase() ?? '?' }}</span>
            </q-avatar>
            <span class="join-token-name">{{ selectedToken?.character.name }}</span>
          </div>

          <div class="dice-display">
            <span class="die-type">d{{ joinRoll?.die ?? 20 }}</span>
            <div v-if="joinRoll && joinRoll.bonus !== 0" class="dice-breakdown">
              <span class="dice-part">{{ joinRoll.roll }}</span>
              <span class="dice-op">{{ joinRoll.bonus > 0 ? '+' : '−' }}</span>
              <span class="dice-part">{{ Math.abs(joinRoll.bonus) }}</span>
              <span class="dice-op">=</span>
              <span class="dice-result">{{ joinRoll.total }}</span>
            </div>
            <span v-else class="dice-result">{{ joinRoll?.total ?? '—' }}</span>
            <span class="dice-label">{{ $t('game.combatPanel.join.initiativeLabel') }}</span>
          </div>
        </div>

        <div class="dialog-footer">
          <button class="btn-cancel" @click="joinDialogOpen = false">{{ $t('common.cancel') }}</button>
          <q-btn
            :label="$t('game.combatPanel.joinBtn')" icon="mdi-sword"
            no-caps
            class="btn-submit"
            :disable="joiningCombat"
            :loading="joiningCombat"
            @click="onJoinCombat"
          />
        </div>
      </div>
    </q-dialog>

    <!-- ── HP Edit Dialog ──────────────────────────────── -->
    <q-dialog v-model="hpDialogOpen">
      <div class="combat-dialog combat-dialog--hp">
        <div class="header-bar" />

        <div class="dialog-header">
          <div class="header-icon">
            <q-icon name="mdi-heart-pulse" size="14px" />
          </div>
          <div class="header-title">{{ $t('game.combatPanel.hp.title', { name: hpTarget?.name }) }}</div>
          <q-btn flat round dense icon="mdi-close" color="white" size="sm" @click="hpDialogOpen = false" />
        </div>

        <div class="dialog-body">
          <q-input
            v-model.number="hpEditCurrent"
            :label="$t('game.combatPanel.hp.currentLabel')"
            type="number" outlined dense dark color="primary"
            :min="0" :max="hpEditMax"
            class="dialog-input"
          >
            <template #prepend>
              <q-icon name="mdi-heart-outline" color="primary" size="18px" />
            </template>
          </q-input>

          <q-input
            v-model.number="hpEditMax"
            :label="$t('game.combatPanel.hp.maxLabel')"
            type="number" outlined dense dark color="primary"
            :min="1"
            class="dialog-input"
          >
            <template #prepend>
              <q-icon name="mdi-heart-plus-outline" color="primary" size="18px" />
            </template>
          </q-input>

          <div>
            <div class="field-label">{{ $t('game.combatPanel.hp.quickApply') }}</div>
            <div class="quick-hp-row">
              <button class="quick-btn quick-btn--neg" @click="hpEditCurrent = Math.max(0, hpEditCurrent - 5)">−5</button>
              <button class="quick-btn quick-btn--neg" @click="hpEditCurrent = Math.max(0, hpEditCurrent - 3)">−3</button>
              <button class="quick-btn quick-btn--neg" @click="hpEditCurrent = Math.max(0, hpEditCurrent - 1)">−1</button>
              <button class="quick-btn quick-btn--pos" @click="hpEditCurrent = Math.min(hpEditMax, hpEditCurrent + 1)">+1</button>
              <button class="quick-btn quick-btn--pos" @click="hpEditCurrent = Math.min(hpEditMax, hpEditCurrent + 3)">+3</button>
              <button class="quick-btn quick-btn--pos" @click="hpEditCurrent = Math.min(hpEditMax, hpEditCurrent + 5)">+5</button>
            </div>
          </div>
        </div>

        <div class="dialog-footer">
          <button class="btn-cancel" @click="hpDialogOpen = false">{{ $t('common.cancel') }}</button>
          <q-btn
            :label="$t('game.combatPanel.hp.applyBtn')" icon="mdi-check"
            no-caps
            class="btn-submit"
            @click="submitHpEdit"
          />
        </div>
      </div>
    </q-dialog>

  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { CombatStore } from 'src/stores/combat';
import { CampaignStore } from 'src/stores/campaign';
import { CharacterStore } from 'src/stores/character';
import { TokenStore } from 'src/stores/token';
import type { CombatParticipantDto } from 'src/interfaces/api/combat/combatParticipantDto';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import dialog from 'src/plugin/dialog';
import { gameSystemRegistry } from 'src/game-systems/core/GameSystemRegistry';
import { mediaUrl } from 'src/utils/mediaUrl';
import { saveSheet, tokenSheet } from 'src/game-systems/core/sheetAccess';

const props = defineProps<{ isMJ: boolean; stageId: string | null }>();

const { t: $t } = useI18n();

const combatStore = CombatStore();
const campaignStore = CampaignStore();
const characterStore = CharacterStore();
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

const tokenAlreadyJoined = computed(() => {
  if (!selectedToken.value || !combatStore.session) return false;
  return combatStore.session.participants.some(
    (p) => p.tokenId === selectedToken.value!.id,
  );
});

// Current turn: index into orderedParticipants
const currentTurnIndex = computed(() => combatStore.session?.currentTurnIndex ?? 0);

// Character image helper
function getCharacterImage(characterId: string): string | null {
  const character = characterStore.getCharacters.find((c) => c.id === characterId);
  if (!character?.mediaFileId) return null;
  return mediaUrl(character.mediaFileId, true);
}

const AVATAR_COLORS = [
  '#b3261e', '#e55b13', '#d18a47', '#c9a227', '#7da63f',
  '#2d7a6e', '#4a6b9a', '#7b4fa6', '#9a3d6e',
];
function avatarColor(name: string): string {
  const idx = name.charCodeAt(0) % AVATAR_COLORS.length;
  return AVATAR_COLORS[idx] ?? '#e55b13';
}

function hpBarStyle(p: CombatParticipantDto) {
  const hp = participantHp(p);
  if (hp.max <= 0) return { width: '0%', background: '#555' };
  const pct = Math.max(0, Math.min(1, hp.current / hp.max));
  const r = Math.round(179 - pct * (179 - 125));
  const g = Math.round(38 + pct * (166 - 38));
  const b = Math.round(30 + pct * (63 - 30));
  return { width: `${Math.round(pct * 100)}%`, background: `rgb(${r}, ${g}, ${b})` };
}

// Batch add dialog
interface BatchItem { token: TokenDto; selected: boolean; initiative: number }
const batchDialogOpen = ref(false);
const batchItems = ref<BatchItem[]>([]);
const batchLoading = ref(false);

const batchSelectedCount = computed(() => batchItems.value.filter((i) => i.selected).length);
const batchAllSelected = computed(() => batchItems.value.length > 0 && batchItems.value.every((i) => i.selected));
const batchSomeSelected = computed(() => batchItems.value.some((i) => i.selected));

function openBatchDialog() {
  const joinedTokenIds = new Set(
    (combatStore.session?.participants ?? []).map((p) => p.tokenId).filter(Boolean),
  );
  const stageTokens = tokenStore.getTokensByStage(props.stageId);
  batchItems.value = stageTokens
    .filter((t) => !joinedTokenIds.has(t.id))
    .map((t) => ({ token: t, selected: true, initiative: rollInitiativeForToken(t) }));
  batchDialogOpen.value = true;
}

interface InitiativeRoll {
  roll:  number
  bonus: number
  total: number
  die:   number
}

function getAdapter() {
  return gameSystemRegistry.get(campaignStore.currentCampaign?.gameSystemKey ?? '')?.adapter;
}

function rollInitiative(sheetData = ''): InitiativeRoll {
  const adapter = getAdapter();
  const die     = adapter?.getInitiativeDie?.() ?? 20;
  const roll    = Math.floor(Math.random() * die) + 1;
  const bonus   = adapter?.getInitiativeBonus(sheetData) ?? 0;
  return { roll, bonus, total: roll + bonus, die };
}

function rollInitiativeForToken(token: TokenDto): number {
  return rollInitiative(tokenSheet(token) ?? '').total;
}


function hpForToken(token: TokenDto): { currentHp: number; maxHp: number } {
  const adapter = gameSystemRegistry.get(campaignStore.currentCampaign?.gameSystemKey ?? '')?.adapter;
  const hp = adapter?.getHp(tokenSheet(token) ?? '') ?? { current: 0, max: 0 };
  return { currentHp: hp.current, maxHp: hp.max };
}

// PV d'un participant : la fiche fait foi dès qu'il a un token (fiche du token si perso non lié).
// Les PV du participant ne servent que pour les entrées sans token (ajoutées à la main).
function participantToken(p: CombatParticipantDto): TokenDto | null {
  if (!p.tokenId) return null;
  return tokenStore.allTokens.find((t) => t.id === p.tokenId) ?? null;
}

function participantHp(p: CombatParticipantDto): { current: number; max: number } {
  const token = participantToken(p);
  const sheet = tokenSheet(token);
  const adapter = getAdapter();
  if (token?.character && sheet && adapter) return adapter.getHp(sheet);
  return { current: p.currentHp, max: p.maxHp };
}

async function setParticipantHp(p: CombatParticipantDto, current: number, max?: number) {
  if (!campaignStore.currentCampaignId || !combatStore.session) return;
  const token = participantToken(p);
  const adapter = getAdapter();
  if (token?.character && tokenSheet(token) && adapter) {
    await saveSheet({ characterId: token.character.id, tokenId: token.id }, adapter.getHpPatch(current));
  }
  // Mirror on the participant (fallback for entries without token, players' HP bar).
  await combatStore.updateParticipant(
    campaignStore.currentCampaignId,
    combatStore.session.id,
    p.id,
    max === undefined ? { currentHp: current } : { currentHp: current, maxHp: max },
  );
}

function rerollInitiative(item: BatchItem) {
  item.initiative = rollInitiativeForToken(item.token);
}

function toggleBatchAll(val: boolean) {
  batchItems.value.forEach((i) => { i.selected = val; });
}

async function onBatchJoin() {
  if (!campaignStore.currentCampaignId || !combatStore.session) return;
  const selected = batchItems.value.filter((i) => i.selected);
  if (selected.length === 0) return;
  batchLoading.value = true;
  try {
    for (const item of selected) {
      const hp = hpForToken(item.token);
      await combatStore.addParticipant(
        campaignStore.currentCampaignId,
        combatStore.session.id,
        {
          name: item.token.character?.name ?? item.token.id,
          characterId: item.token.character?.id,
          initiative: item.initiative,
          currentHp: hp.currentHp,
          maxHp: hp.maxHp,
          hpVisible: true,
        },
      );
    }
    batchDialogOpen.value = false;
  } finally {
    batchLoading.value = false;
  }
}

// Combat actions (MJ)
async function onStartCombat() {
  if (!campaignStore.currentCampaignId) return;
  await combatStore.startSession(campaignStore.currentCampaignId);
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

async function onRemoveParticipant(participantId: string) {
  if (!campaignStore.currentCampaignId || !combatStore.session) return;
  await combatStore.removeParticipant(
    campaignStore.currentCampaignId,
    combatStore.session.id,
    participantId,
  );
}

// HP edit
const hpDialogOpen = ref(false);
const hpTarget = ref<CombatParticipantDto | null>(null);
const hpEditCurrent = ref(0);
const hpEditMax = ref(1);

function openHpDialog(p: CombatParticipantDto) {
  hpTarget.value = p;
  const hp = participantHp(p);
  hpEditCurrent.value = hp.current;
  hpEditMax.value = hp.max > 0 ? hp.max : 10;
  hpDialogOpen.value = true;
}

async function submitHpEdit() {
  if (!hpTarget.value) return;
  hpDialogOpen.value = false;
  await setParticipantHp(hpTarget.value, hpEditCurrent.value, hpEditMax.value);
}

async function applyHpDelta(p: CombatParticipantDto, delta: number) {
  const hp = participantHp(p);
  await setParticipantHp(p, Math.max(0, Math.min(hp.max, hp.current + delta)));
}

// Join flow (player + token selected)
const joinDialogOpen = ref(false);
const joinRoll = ref<InitiativeRoll | null>(null);
const joiningCombat = ref(false);

function openJoinDialog() {
  const sheetData = tokenSheet(selectedToken.value) ?? '';
  joinRoll.value = rollInitiative(sheetData);
  joinDialogOpen.value = true;
}

async function onJoinCombat() {
  if (!joinRoll.value || !selectedToken.value) return;
  if (!campaignStore.currentCampaignId || !combatStore.session) return;
  joiningCombat.value = true;
  try {
    await combatStore.joinWithToken(
      campaignStore.currentCampaignId,
      combatStore.session.id,
      { tokenId: selectedToken.value.id, initiative: joinRoll.value.total },
    );
    joinDialogOpen.value = false;
  } finally {
    joiningCombat.value = false;
  }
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
.participants-list {
  flex: 1;
  overflow-y: auto;
  padding: 4px 0;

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

.participant-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-bottom: 1px solid rgba(99, 102, 241, 0.06);
  transition: background 150ms ease;

  &:hover {
    background: rgba(99, 102, 241, 0.04);
    .mj-col { opacity: 1; }
  }

  &--active {
    background: rgba(99, 102, 241, 0.10);
    border-left: 2px solid rgba(99, 102, 241, 0.60);
    padding-left: 10px;
    box-shadow: inset 0 0 16px rgba(99, 102, 241, 0.08);
  }
}

.turn-col {
  width: 16px;
  flex-shrink: 0;
  display: flex;
  justify-content: center;
}

.portrait-col { flex-shrink: 0; }

.info-col { min-width: 0; }

.participant-name {
  font-size: 12px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #EEF2FF;
}

.init-badge {
  display: flex;
  align-items: center;
  gap: 3px;
  padding: 2px 6px;
  border-radius: 10px;
  background: rgba(251, 191, 36, 0.08);
  border: 1px solid rgba(251, 191, 36, 0.18);
  color: rgba(251, 191, 36, 0.60);
  flex-shrink: 0;

  &--active {
    background: rgba(251, 191, 36, 0.18);
    border-color: rgba(251, 191, 36, 0.45);
    color: #FBBF24;
  }
}

.init-val {
  font-size: 10px;
  font-weight: 700;
  line-height: 1;
}

.hp-col {
  flex-shrink: 0;
  width: 64px;
}

.hp-bar-track {
  width: 100%;
  height: 4px;
  background: rgba(255, 255, 255, 0.07);
  border-radius: 3px;
  overflow: hidden;
}

.hp-bar-fill {
  height: 100%;
  border-radius: 3px;
  transition: width 350ms ease, background 350ms ease;
}

.hp-text {
  text-align: center;
  margin-top: 3px;
  white-space: nowrap;
}

.hp-val {
  font-size: 10px;
  color: rgba(165, 180, 252, 0.55);
}

.mj-col {
  display: flex;
  gap: 0;
  flex-shrink: 0;
  opacity: 0;
  transition: opacity 150ms ease;
}

.ellipsis {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ── Shared dialog base ─────────────────────────────────── */
.combat-dialog {
  max-width: 96vw;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  background: rgba(20, 17, 56, 0.82);
  backdrop-filter: blur(24px) saturate(1.5);
  -webkit-backdrop-filter: blur(24px) saturate(1.5);
  border: 1px solid rgba(167, 139, 250, 0.18);
  border-radius: 20px;
  box-shadow:
    0 24px 60px rgba(0, 0, 0, 0.42),
    0 0 0 1px rgba(255, 255, 255, 0.06),
    inset 0 1px 0 rgba(255, 255, 255, 0.08);
  overflow: hidden;
  color: #EEF2FF;

  &--batch { width: 480px; }
  &--join  { width: 360px; }
  &--hp    { width: 320px; }
}

.header-bar {
  height: 3px;
  background: linear-gradient(90deg, #6366F1 0%, #A78BFA 55%, #F59E0B 100%);
  flex-shrink: 0;
}

.dialog-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 16px 20px;
  background: rgba(99, 102, 241, 0.08);
  border-bottom: 1px solid rgba(167, 139, 250, 0.12);
  flex-shrink: 0;
}

.header-icon {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: rgba(99, 102, 241, 0.15);
  border: 1px solid rgba(167, 139, 250, 0.20);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #A78BFA;
}

.header-title {
  flex: 1;
  font-family: 'Gloock', serif;
  font-size: 1rem;
  color: #EEF2FF;
}

.dialog-body {
  flex: 1;
  overflow-y: auto;
  padding: 16px 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;

  &--centered {
    align-items: center;
    justify-content: center;
    gap: 20px;
    padding: 24px 20px;
  }

  &::-webkit-scrollbar { width: 3px; }
  &::-webkit-scrollbar-track { background: transparent; }
  &::-webkit-scrollbar-thumb { background: rgba(99, 102, 241, 0.25); border-radius: 2px; }
}

.dialog-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: 12px 20px;
  border-top: 1px solid rgba(167, 139, 250, 0.10);
  flex-shrink: 0;
}

/* ── Batch dialog internals ─────────────────────────────── */
.batch-select-all {
  padding: 0 4px 2px;
  color: rgba(165, 180, 252, 0.55);
}

.batch-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  max-height: 300px;
  overflow-y: auto;

  &::-webkit-scrollbar { width: 3px; }
  &::-webkit-scrollbar-track { background: transparent; }
  &::-webkit-scrollbar-thumb { background: rgba(99, 102, 241, 0.25); border-radius: 2px; }
}

.batch-row {
  display: flex;
  align-items: center;
  padding: 6px 8px;
  border-radius: 8px;
  cursor: pointer;
  transition: background 120ms ease;
  gap: 6px;

  &:hover { background: rgba(99, 102, 241, 0.06); }
  &--selected { background: rgba(99, 102, 241, 0.08); }
}

.batch-name {
  font-size: 12px;
  color: #EEF2FF;
}

/* ── Join dialog internals ──────────────────────────────── */
.join-token-name {
  font-family: 'Gloock', serif;
  font-size: 1rem;
  color: #EEF2FF;
}

.dice-display {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 20px 40px;
  border: 1px solid rgba(251, 191, 36, 0.35);
  border-radius: 14px;
  background: rgba(251, 191, 36, 0.06);
}

.die-type {
  font-size: 0.85rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  color: rgba(251, 191, 36, 0.55);
  background: rgba(251, 191, 36, 0.10);
  border: 1px solid rgba(251, 191, 36, 0.25);
  border-radius: 6px;
  padding: 2px 8px;
}

.dice-breakdown {
  display: flex;
  align-items: baseline;
  gap: 6px;
}

.dice-part {
  font-size: 1.6rem;
  font-weight: 700;
  line-height: 1;
  color: rgba(251, 191, 36, 0.70);
}

.dice-op {
  font-size: 1.1rem;
  font-weight: 600;
  color: rgba(251, 191, 36, 0.40);
}

.dice-result {
  font-size: 2.4rem;
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.02em;
  color: #FBBF24;
}

.dice-label {
  font-size: 10px;
  letter-spacing: 0.10em;
  text-transform: uppercase;
  color: rgba(251, 191, 36, 0.45);
}

/* ── HP dialog internals ────────────────────────────────── */
.field-label {
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: rgba(165, 180, 252, 0.55);
  margin-bottom: 6px;
}

.quick-hp-row {
  display: flex;
  gap: 6px;
}

.quick-btn {
  flex: 1;
  padding: 5px 4px;
  border-radius: 7px;
  border: 1px solid;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  font-family: 'Inter', sans-serif;
  transition: all 120ms;

  &--neg {
    background: rgba(239, 68, 68, 0.08);
    border-color: rgba(239, 68, 68, 0.22);
    color: #F87171;
    &:hover { background: rgba(239, 68, 68, 0.16); }
  }

  &--pos {
    background: rgba(52, 211, 153, 0.08);
    border-color: rgba(52, 211, 153, 0.22);
    color: #34D399;
    &:hover { background: rgba(52, 211, 153, 0.16); }
  }
}

/* ── Shared footer buttons ──────────────────────────────── */
.btn-cancel {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 13px;
  color: rgba(165, 180, 252, 0.55);
  padding: 8px 12px;
  border-radius: 6px;
  transition: color 150ms, background 150ms;
  font-family: 'Inter', sans-serif;

  &:hover { color: rgba(165, 180, 252, 0.90); background: rgba(255, 255, 255, 0.05); }
  &:disabled { opacity: 0.40; cursor: not-allowed; }
}

.btn-submit {
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%) !important;
  color: #fff !important;
  font-size: 13px !important;
  font-weight: 600 !important;
  padding: 6px 20px !important;
  border-radius: 8px !important;
  box-shadow: 0 4px 14px rgba(99, 102, 241, 0.40) !important;

  &:hover:not([disabled]) {
    box-shadow: 0 6px 18px rgba(99, 102, 241, 0.55) !important;
    transform: translateY(-1px);
  }
}

/* ── Dialog inputs ──────────────────────────────────────── */
.dialog-input {
  :deep(.q-field__control) {
    background: rgba(255, 255, 255, 0.05);
    border-radius: 8px;
  }
  :deep(.q-field--outlined .q-field__control:before) {
    border-color: rgba(167, 139, 250, 0.20);
    border-radius: 8px;
  }
  :deep(.q-field--outlined.q-field--focused .q-field__control:after) {
    border-color: rgba(99, 102, 241, 0.55);
    border-radius: 8px;
    box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.12);
  }
  :deep(.q-field__label) { color: rgba(165, 180, 252, 0.55); font-family: 'Inter', sans-serif; }
  :deep(.q-field__native), :deep(.q-field__input) { color: #EEF2FF; font-family: 'Inter', sans-serif; font-size: 14px; }
}

/* ── Avatars ────────────────────────────────────────────── */
.avatar-letter {
  font-size: 1.2rem;
  font-weight: 700;
  color: #f0e4d2;
}

.avatar-letter-sm {
  font-size: 0.82rem;
  font-weight: 700;
  color: #f0e4d2;
}
</style>
