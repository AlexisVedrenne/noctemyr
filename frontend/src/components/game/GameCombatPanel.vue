<template>
  <div class="combat-panel">
    <!-- Header -->
    <q-card-section class="q-pb-xs combat-header">
      <div class="row items-center q-gutter-sm">
        <q-icon name="mdi-sword-cross" color="primary" size="sm" />
        <div class="col text-subtitle2 text-cream">
          <span v-if="combatStore.hasActiveSession">
            Combat — Round {{ combatStore.session?.roundNumber ?? 1 }}
          </span>
          <span v-else>Combat</span>
        </div>
        <template v-if="isMJ && combatStore.hasActiveSession">
          <q-btn
            v-if="stageId"
            dense flat round size="sm"
            icon="group_add" color="primary"
            @click="openBatchDialog"
          >
            <q-tooltip>Ajouter des participants</q-tooltip>
          </q-btn>
          <q-btn
            dense flat round size="sm"
            icon="skip_next" color="accent"
            :loading="combatStore.loading"
            @click="onNextTurn"
          >
            <q-tooltip>Tour suivant</q-tooltip>
          </q-btn>
          <q-btn
            dense flat round size="sm"
            icon="stop_circle" color="negative"
            :loading="combatStore.loading"
            @click="onEndCombat"
          >
            <q-tooltip>Terminer le combat</q-tooltip>
          </q-btn>
        </template>
        <q-btn
          v-else-if="isMJ && !combatStore.hasActiveSession"
          dense no-caps color="primary"
          icon="mdi-sword" label="Démarrer"
          size="sm"
          :loading="combatStore.loading"
          @click="onStartCombat"
        />
      </div>
    </q-card-section>

    <q-separator dark />

    <!-- Empty state -->
    <div
      v-if="!combatStore.hasActiveSession"
      class="column items-center justify-center text-center q-pa-xl empty-state"
    >
      <q-icon name="mdi-sword-cross" size="48px" color="grey-7" class="q-mb-md" />
      <div class="text-body2 text-muted q-mb-sm">Aucun combat en cours.</div>
      <q-btn
        v-if="isMJ"
        color="primary" no-caps
        icon="mdi-sword" label="Démarrer un combat"
        :loading="combatStore.loading"
        @click="onStartCombat"
      />
    </div>

    <!-- Active combat -->
    <template v-else>
      <!-- Join strip — visible when a token is selected and not yet in combat -->
      <div v-if="selectedToken && !tokenAlreadyJoined" class="join-strip">
        <q-avatar size="36px" :color="avatarColor(selectedToken.character.name)">
          <img
            v-if="selectedToken.character.mediaFileId"
            :src="`${apiBase}/media/file/${selectedToken.character.mediaFileId}?thumbnail=true`"
          />
          <span v-else class="avatar-letter-sm">{{ selectedToken.character.name.charAt(0).toUpperCase() }}</span>
        </q-avatar>
        <span class="col text-caption text-cream ellipsis q-ml-sm">{{ selectedToken.character.name }}</span>
        <q-btn
          dense no-caps unelevated
          color="primary" size="sm"
          icon="mdi-dice-d20" label="Rejoindre"
          @click="openJoinDialog"
        />
      </div>

      <!-- Already joined badge -->
      <div v-else-if="selectedToken && tokenAlreadyJoined" class="joined-badge row items-center q-px-md q-py-xs q-gutter-xs">
        <q-icon name="check_circle" color="positive" size="14px" />
        <span class="text-caption text-positive">{{ selectedToken.character.name }} est dans le combat</span>
      </div>

      <!-- Participants list -->
      <div class="participants-list">
        <div
          v-if="combatStore.orderedParticipants.length === 0"
          class="text-caption text-muted text-center q-pa-lg"
        >
          Aucun participant. Sélectionnez un token pour rejoindre.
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
              name="mdi-crown" color="accent" size="14px"
            />
          </div>

          <!-- Portrait -->
          <q-avatar size="36px" :color="avatarColor(p.name)" class="portrait-col">
            <img
              v-if="p.characterId && getCharacterImage(p.characterId)"
              :src="getCharacterImage(p.characterId) ?? undefined"
            />
            <span v-else class="avatar-letter-sm">{{ p.name.charAt(0).toUpperCase() }}</span>
          </q-avatar>

          <!-- Name + initiative -->
          <div class="info-col col">
            <div class="participant-name text-caption text-cream">{{ p.name }}</div>
          </div>

          <!-- Initiative badge -->
          <div class="init-badge" :class="{ 'init-badge--active': index === currentTurnIndex }">
            <q-icon name="mdi-dice-d20" size="11px" />
            <span class="init-val">{{ p.initiative }}</span>
          </div>

          <!-- HP (MJ only) -->
          <div v-if="isMJ" class="hp-col" @click.stop>
            <div class="hp-bar-track">
              <div class="hp-bar-fill" :style="hpBarStyle(p)" />
            </div>
            <div
              v-if="p.maxHp > 0"
              class="hp-text text-caption row items-center justify-center q-gutter-xs no-wrap"
            >
              <q-btn flat round dense size="xs" icon="remove" color="negative"
                @click="applyHpDelta(p, -1)" :disable="p.currentHp <= 0" />
              <span
                class="cursor-pointer"
                @click="openHpDialog(p)"
              >{{ p.currentHp }}/{{ p.maxHp }}</span>
              <q-btn flat round dense size="xs" icon="add" color="positive"
                @click="applyHpDelta(p, +1)" :disable="p.currentHp >= p.maxHp" />
            </div>
            <div v-else class="hp-text text-caption text-center cursor-pointer" @click="openHpDialog(p)">—</div>
          </div>

          <!-- Target button -->
          <q-btn
            flat round dense size="xs"
            :icon="combatStore.targetParticipantId === p.id ? 'mdi-target' : 'mdi-target-variant'"
            :color="combatStore.targetParticipantId === p.id ? 'negative' : 'grey-7'"
            @click.stop="combatStore.setTarget(combatStore.targetParticipantId === p.id ? null : p.id)"
          >
            <q-tooltip>{{ combatStore.targetParticipantId === p.id ? 'Déscibler' : 'Cibler' }}</q-tooltip>
          </q-btn>

          <!-- MJ controls -->
          <div v-if="isMJ" class="mj-col">
            <q-btn flat round dense size="xs" icon="close" color="grey-6" @click.stop="onRemoveParticipant(p.id)">
              <q-tooltip>Retirer</q-tooltip>
            </q-btn>
          </div>
        </div>
      </div>
    </template>

    <!-- Batch Add Dialog (MJ only) -->
    <q-dialog v-model="batchDialogOpen" persistent>
      <q-card style="min-width: 360px; max-width: 480px; width: 100%" dark class="combat-dialog">
        <q-card-section class="row items-center dialog-header">
          <q-icon name="group_add" color="primary" class="q-mr-sm" />
          <div class="text-subtitle1 text-cream">Ajouter des participants</div>
          <q-space />
          <q-btn flat round dense icon="close" color="grey-5" v-close-popup />
        </q-card-section>

        <q-separator dark />

        <q-card-section class="q-pa-sm">
          <div v-if="batchItems.length === 0" class="text-caption text-muted text-center q-pa-md">
            Tous les tokens de cette scène participent déjà au combat.
          </div>
          <template v-else>
            <!-- Select all toggle -->
            <div class="row items-center q-px-sm q-pb-xs">
              <q-checkbox
                dense dark
                :model-value="batchAllSelected"
                :indeterminate="batchSomeSelected && !batchAllSelected"
                @update:model-value="toggleBatchAll"
                label="Tout sélectionner"
                color="primary"
                class="text-caption text-muted"
              />
            </div>
            <q-separator dark class="q-mb-xs" />

            <!-- Token rows -->
            <div class="batch-list">
              <div
                v-for="item in batchItems"
                :key="item.token.id"
                class="batch-row"
                :class="{ 'batch-row--selected': item.selected }"
                @click="item.selected = !item.selected"
              >
                <q-checkbox dense dark v-model="item.selected" color="primary" @click.stop />

                <q-avatar size="32px" :color="avatarColor(item.token.character.name)" class="q-ml-xs">
                  <img
                    v-if="item.token.character.mediaFileId"
                    :src="`${apiBase}/media/file/${item.token.character.mediaFileId}?thumbnail=true`"
                  />
                  <span v-else class="avatar-letter-sm">{{ item.token.character.name.charAt(0).toUpperCase() }}</span>
                </q-avatar>

                <span class="col text-caption text-cream ellipsis q-ml-sm">{{ item.token.character.name }}</span>

                <!-- Initiative display + reroll -->
                <div class="batch-init" :class="{ 'batch-init--active': item.selected }">
                  <q-icon name="mdi-dice-d20" size="11px" />
                  <span class="init-val">{{ item.initiative }}</span>
                </div>
                <q-btn
                  flat round dense size="xs"
                  icon="casino" color="grey-5"
                  @click.stop="rerollInitiative(item)"
                >
                  <q-tooltip>Relancer</q-tooltip>
                </q-btn>
              </div>
            </div>
          </template>
        </q-card-section>

        <q-card-actions align="right" class="dialog-footer">
          <q-btn flat label="Annuler" color="grey-6" v-close-popup />
          <q-btn
            v-if="batchItems.length > 0"
            color="primary"
            :label="`Ajouter (${batchSelectedCount})`"
            :disable="batchSelectedCount === 0 || batchLoading"
            :loading="batchLoading"
            @click="onBatchJoin"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <!-- Join Dialog (token → d20) -->
    <q-dialog v-model="joinDialogOpen" persistent>
      <q-card style="min-width: 300px; max-width: 380px; width: 100%" dark class="combat-dialog">
        <q-card-section class="row items-center dialog-header">
          <q-icon name="mdi-sword-cross" color="primary" class="q-mr-sm" />
          <div class="text-subtitle1 text-cream">Rejoindre le combat</div>
          <q-space />
          <q-btn flat round dense icon="close" color="grey-5" v-close-popup />
        </q-card-section>

        <q-separator dark />

        <q-card-section class="column items-center q-gutter-md q-py-lg">
          <!-- Token info -->
          <div class="row items-center q-gutter-sm">
            <q-avatar size="48px" :color="selectedToken ? avatarColor(selectedToken.character.name) : 'grey-8'">
              <img
                v-if="selectedToken?.character.mediaFileId"
                :src="`${apiBase}/media/file/${selectedToken.character.mediaFileId}?thumbnail=true`"
              />
              <span v-else class="avatar-letter">{{ selectedToken?.character.name.charAt(0).toUpperCase() ?? '?' }}</span>
            </q-avatar>
            <span class="text-subtitle2 text-cream">{{ selectedToken?.character.name }}</span>
          </div>

          <!-- Dice result display (auto-rolled on open) -->
          <div class="dice-display dice-display--rolled">
            <q-icon name="mdi-dice-d20" size="28px" color="amber-4" />
            <span class="dice-result text-amber-4">{{ joinInitiative }}</span>
            <span class="text-muted text-caption dice-label">Initiative</span>
          </div>
        </q-card-section>

        <q-card-actions align="right" class="dialog-footer">
          <q-btn flat label="Annuler" color="grey-6" v-close-popup />
          <q-btn
            color="primary" label="Rejoindre"
            :disable="joiningCombat"
            :loading="joiningCombat"
            @click="onJoinCombat"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <!-- HP edit dialog (MJ) -->
    <q-dialog v-model="hpDialogOpen">
      <q-card style="min-width: 260px; background: #1e1e2e;">
        <q-card-section>
          <div class="text-subtitle2 text-accent">
            {{ hpTarget?.name }} — PV
          </div>
        </q-card-section>
        <q-card-section class="column q-gutter-sm">
          <q-input
            v-model.number="hpEditCurrent"
            label="PV actuels"
            type="number" dense outlined color="accent"
            :min="0" :max="hpEditMax"
          />
          <q-input
            v-model.number="hpEditMax"
            label="PV max"
            type="number" dense outlined color="accent"
            :min="1"
          />
        </q-card-section>
        <q-card-section class="q-pt-none">
          <div class="text-caption text-grey-6">Application rapide :</div>
          <div class="row q-gutter-xs q-mt-xs">
            <q-btn dense no-caps size="sm" color="negative" label="-5" @click="hpEditCurrent = Math.max(0, hpEditCurrent - 5)" />
            <q-btn dense no-caps size="sm" color="negative" label="-3" @click="hpEditCurrent = Math.max(0, hpEditCurrent - 3)" />
            <q-btn dense no-caps size="sm" color="negative" label="-1" @click="hpEditCurrent = Math.max(0, hpEditCurrent - 1)" />
            <q-btn dense no-caps size="sm" color="positive" label="+1" @click="hpEditCurrent = Math.min(hpEditMax, hpEditCurrent + 1)" />
            <q-btn dense no-caps size="sm" color="positive" label="+3" @click="hpEditCurrent = Math.min(hpEditMax, hpEditCurrent + 3)" />
            <q-btn dense no-caps size="sm" color="positive" label="+5" @click="hpEditCurrent = Math.min(hpEditMax, hpEditCurrent + 5)" />
          </div>
        </q-card-section>
        <q-card-actions align="right">
          <q-btn flat no-caps label="Annuler" @click="hpDialogOpen = false" />
          <q-btn flat no-caps color="accent" label="Appliquer" @click="submitHpEdit" />
        </q-card-actions>
      </q-card>
    </q-dialog>

  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { CombatStore } from 'src/stores/combat';
import { CampaignStore } from 'src/stores/campaign';
import { CharacterStore } from 'src/stores/character';
import { TokenStore } from 'src/stores/token';
import type { CombatParticipantDto } from 'src/interfaces/api/combat/combatParticipantDto';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import { api } from 'src/boot/axios';
import dialog from 'src/plugin/dialog';
import { parseSheet } from 'src/game-systems/simple-jdr/types';

const props = defineProps<{ isMJ: boolean; stageId: string | null }>();

const combatStore = CombatStore();
const campaignStore = CampaignStore();
const characterStore = CharacterStore();
const tokenStore = TokenStore();

const apiBase = api.defaults.baseURL;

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
  return `${apiBase}/media/file/${character.mediaFileId}?thumbnail=true`;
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
  if (p.maxHp <= 0) return { width: '0%', background: '#555' };
  const pct = Math.max(0, Math.min(1, p.currentHp / p.maxHp));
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

function rollD20(): number {
  return Math.floor(Math.random() * 20) + 1;
}

function rollInitiativeForToken(token: TokenDto): number {
  const key = campaignStore.currentCampaign?.gameSystemKey;
  if (key === 'simple-jdr' && token.character?.sheetData) {
    const sheet = parseSheet(token.character.sheetData);
    return rollD20() + sheet.agilite + (sheet.talent === 'agile' ? 2 : 0);
  }
  return rollD20();
}

function hpForToken(token: TokenDto): { currentHp: number; maxHp: number } {
  const key = campaignStore.currentCampaign?.gameSystemKey;
  if (key === 'simple-jdr' && token.character?.sheetData) {
    const sheet = parseSheet(token.character.sheetData);
    return { currentHp: sheet.pvCurrent, maxHp: sheet.pvMax };
  }
  return { currentHp: 0, maxHp: 0 };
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
    'Terminer le combat',
    'Voulez-vous vraiment terminer ce combat ?',
    'Terminer',
    async () => {
      await combatStore.endSession(campaignStore.currentCampaignId!, combatStore.session!.id);
    },
    'Fin du combat...',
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
  hpEditCurrent.value = p.currentHp;
  hpEditMax.value = p.maxHp > 0 ? p.maxHp : 10;
  hpDialogOpen.value = true;
}

async function submitHpEdit() {
  if (!hpTarget.value || !campaignStore.currentCampaignId || !combatStore.session) return;
  hpDialogOpen.value = false;
  await combatStore.updateParticipant(
    campaignStore.currentCampaignId,
    combatStore.session.id,
    hpTarget.value.id,
    { currentHp: hpEditCurrent.value, maxHp: hpEditMax.value },
  );
}

async function applyHpDelta(p: CombatParticipantDto, delta: number) {
  if (!campaignStore.currentCampaignId || !combatStore.session) return;
  const newHp = Math.max(0, Math.min(p.maxHp, p.currentHp + delta));
  await combatStore.updateParticipant(
    campaignStore.currentCampaignId,
    combatStore.session.id,
    p.id,
    { currentHp: newHp },
  );
}

// Join flow (player + token selected)
const joinDialogOpen = ref(false);
const joinInitiative = ref<number | null>(null);
const joiningCombat = ref(false);

function openJoinDialog() {
  joinInitiative.value = selectedToken.value
    ? rollInitiativeForToken(selectedToken.value)
    : rollD20();
  joinDialogOpen.value = true;
}

async function onJoinCombat() {
  if (joinInitiative.value === null || !selectedToken.value) return;
  if (!campaignStore.currentCampaignId || !combatStore.session) return;
  joiningCombat.value = true;
  try {
    await combatStore.joinWithToken(
      campaignStore.currentCampaignId,
      combatStore.session.id,
      { tokenId: selectedToken.value.id, initiative: joinInitiative.value },
    );
    joinDialogOpen.value = false;
  } finally {
    joiningCombat.value = false;
  }
}

</script>

<style scoped lang="scss">
.combat-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: rgba(13, 9, 6, 0.4);
}

.combat-header {
  border-bottom: 1px solid rgba(229, 91, 19, 0.15);
}

.text-cream { color: #f0e4d2; }
.text-muted { color: #9a8878; }

.empty-state {
  flex: 1;
  color: #9a8878;
}

// Join strip
.join-strip {
  display: flex;
  align-items: center;
  padding: 8px 12px;
  background: rgba(229, 91, 19, 0.08);
  border-bottom: 1px solid rgba(229, 91, 19, 0.2);
  gap: 8px;
}

.joined-badge {
  background: rgba(76, 175, 80, 0.08);
  border-bottom: 1px solid rgba(76, 175, 80, 0.2);
}

// Participants list
.participants-list {
  flex: 1;
  overflow-y: auto;
  padding: 4px 0;

  &::-webkit-scrollbar { width: 4px; }
  &::-webkit-scrollbar-track { background: rgba(25, 15, 8, 0.4); }
  &::-webkit-scrollbar-thumb { background: rgba(229, 91, 19, 0.3); border-radius: 2px; }
}

.participant-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-bottom: 1px solid rgba(229, 91, 19, 0.06);
  transition: background 150ms ease;

  &:hover {
    background: rgba(229, 91, 19, 0.04);

    .mj-col { opacity: 1; }
  }

  &--active {
    background: rgba(229, 91, 19, 0.12);
    border-left: 3px solid rgba(229, 91, 19, 0.8);
    box-shadow: inset 0 0 16px rgba(229, 91, 19, 0.1), 0 0 8px rgba(229, 91, 19, 0.06);
    padding-left: 9px;
  }
}

.turn-col {
  width: 16px;
  flex-shrink: 0;
  display: flex;
  justify-content: center;
}

.portrait-col { flex-shrink: 0; }

.info-col {
  min-width: 0;
}

.participant-name {
  font-size: 0.78rem;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #f0e4d2;
}

.init-badge {
  display: flex;
  align-items: center;
  gap: 3px;
  padding: 2px 6px;
  border-radius: 10px;
  background: rgba(201, 162, 39, 0.1);
  border: 1px solid rgba(201, 162, 39, 0.2);
  color: #b8943a;
  flex-shrink: 0;

  &--active {
    background: rgba(201, 162, 39, 0.22);
    border-color: rgba(201, 162, 39, 0.5);
    color: #f0c040;
  }
}

.init-val {
  font-size: 0.72rem;
  font-weight: 700;
  line-height: 1;
}

.hp-col {
  flex-shrink: 0;
  width: 64px;
}

.hp-bar-track {
  width: 100%;
  height: 5px;
  background: rgba(255, 255, 255, 0.08);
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
  color: #9a8878;
  font-size: 0.62rem;
  margin-top: 3px;
  white-space: nowrap;
}

.mj-col {
  display: flex;
  gap: 0;
  flex-shrink: 0;
  opacity: 0;
  transition: opacity 150ms ease;
}

// Batch dialog
.batch-list {
  max-height: 320px;
  overflow-y: auto;

  &::-webkit-scrollbar { width: 4px; }
  &::-webkit-scrollbar-track { background: rgba(25, 15, 8, 0.4); }
  &::-webkit-scrollbar-thumb { background: rgba(229, 91, 19, 0.3); border-radius: 2px; }
}

.batch-row {
  display: flex;
  align-items: center;
  padding: 6px 8px;
  border-radius: 6px;
  cursor: pointer;
  transition: background 120ms ease;
  gap: 4px;

  &:hover { background: rgba(229, 91, 19, 0.06); }

  &--selected { background: rgba(229, 91, 19, 0.08); }
}

.batch-init {
  display: flex;
  align-items: center;
  gap: 3px;
  padding: 2px 6px;
  border-radius: 10px;
  background: rgba(201, 162, 39, 0.1);
  border: 1px solid rgba(201, 162, 39, 0.2);
  color: #b8943a;
  flex-shrink: 0;

  &--active {
    background: rgba(201, 162, 39, 0.18);
    border-color: rgba(201, 162, 39, 0.4);
    color: #f0c040;
  }
}

// Dialogs
.combat-dialog {
  background: rgba(19, 12, 8, 0.97);
  border: 1px solid rgba(229, 91, 19, 0.25);
}

.dialog-header {
  background: rgba(229, 91, 19, 0.08);
}

.dialog-footer {
  background: rgba(229, 91, 19, 0.05);
  border-top: 1px solid rgba(229, 91, 19, 0.12);
}

// Join dialog dice display
.dice-display {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 20px 32px;
  border: 1px solid rgba(201, 162, 39, 0.4);
  border-radius: 12px;
  background: rgba(201, 162, 39, 0.06);
  min-width: 120px;

  &--rolled {
    border-color: rgba(201, 162, 39, 0.55);
    background: rgba(201, 162, 39, 0.08);
  }
}

.dice-result {
  font-size: 2.4rem;
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.02em;
}

.dice-label {
  font-size: 0.65rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #7a6a55;
}

.avatar-letter {
  font-size: 1.2rem;
  font-weight: 700;
  color: #f0e4d2;
}

.avatar-letter-sm {
  font-size: 0.85rem;
  font-weight: 700;
  color: #f0e4d2;
}

.ellipsis {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
