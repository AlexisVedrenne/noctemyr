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
        <template v-if="isMJ">
          <q-btn
            v-if="combatStore.hasActiveSession"
            dense
            flat
            round
            size="sm"
            icon="skip_next"
            color="accent"
            @click="onNextTurn"
            :loading="combatStore.loading"
          >
            <q-tooltip>Tour suivant</q-tooltip>
          </q-btn>
          <q-btn
            v-if="combatStore.hasActiveSession"
            dense
            flat
            round
            size="sm"
            icon="add"
            color="primary"
            @click="openAddDialog"
          >
            <q-tooltip>Ajouter un participant</q-tooltip>
          </q-btn>
          <q-btn
            v-if="combatStore.hasActiveSession"
            dense
            flat
            round
            size="sm"
            icon="stop_circle"
            color="negative"
            @click="onEndCombat"
            :loading="combatStore.loading"
          >
            <q-tooltip>Terminer le combat</q-tooltip>
          </q-btn>
          <q-btn
            v-else
            dense
            no-caps
            color="primary"
            icon="mdi-sword"
            label="Démarrer"
            size="sm"
            @click="onStartCombat"
            :loading="combatStore.loading"
          />
        </template>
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
        color="primary"
        no-caps
        icon="mdi-sword"
        label="Démarrer un combat"
        @click="onStartCombat"
        :loading="combatStore.loading"
      />
    </div>

    <!-- Participant cards — horizontal scrollable strip -->
    <div v-else class="participants-scroll">
      <div class="participants-row">
        <div
          v-for="(participant, index) in combatStore.orderedParticipants"
          :key="participant.id"
          class="participant-card"
          :class="{ 'participant-card--active': index === combatStore.session!.currentTurnIndex }"
          draggable="true"
          @dragstart="onDragStart($event, index)"
          @dragover.prevent="onDragOver($event)"
          @drop="onDrop($event, index)"
        >
          <!-- Active turn crown -->
          <div v-if="index === combatStore.session!.currentTurnIndex" class="active-crown">
            <q-icon name="mdi-crown" color="accent" size="14px" />
          </div>

          <!-- Portrait -->
          <div class="portrait-wrapper">
            <q-avatar size="52px" :color="avatarColor(participant.name)">
              <img
                v-if="participant.characterId && getCharacterImage(participant.characterId)"
                :src="getCharacterImage(participant.characterId) ?? undefined"
              />
              <span v-else class="avatar-letter">{{ participant.name.charAt(0).toUpperCase() }}</span>
            </q-avatar>
          </div>

          <!-- Name -->
          <div class="participant-name text-caption text-cream" :title="participant.name">
            {{ participant.name }}
          </div>

          <!-- Initiative badge -->
          <q-badge class="init-badge" text-color="dark">
            <q-icon name="mdi-dice-d20" size="10px" class="q-mr-xs" />
            {{ participant.initiative }}
          </q-badge>

          <!-- HP bar -->
          <div
            v-if="isMJ || participant.hpVisible"
            class="hp-section"
          >
            <div class="hp-bar-track">
              <div
                class="hp-bar-fill"
                :style="hpBarStyle(participant)"
              />
            </div>
            <div class="hp-text text-caption">
              {{ participant.currentHp }}/{{ participant.maxHp }}
            </div>
          </div>

          <!-- MJ hover controls -->
          <div v-if="isMJ" class="mj-controls">
            <q-btn
              flat round dense size="xs"
              icon="remove"
              color="negative"
              @click.stop="onHpChange(participant, -1)"
            >
              <q-tooltip>-1 PV</q-tooltip>
            </q-btn>
            <q-btn
              flat round dense size="xs"
              icon="add"
              color="positive"
              @click.stop="onHpChange(participant, 1)"
            >
              <q-tooltip>+1 PV</q-tooltip>
            </q-btn>
            <q-btn
              flat round dense size="xs"
              icon="delete"
              color="grey-6"
              @click.stop="onRemoveParticipant(participant.id)"
            >
              <q-tooltip>Retirer</q-tooltip>
            </q-btn>
          </div>
        </div>

        <!-- Empty participants placeholder -->
        <div
          v-if="combatStore.orderedParticipants.length === 0"
          class="no-participants text-caption text-muted q-pa-md"
        >
          Aucun participant. Ajoutez des combattants via le bouton +.
        </div>
      </div>
    </div>

    <!-- Add Participant Dialog -->
    <q-dialog v-model="addDialogOpen" persistent>
      <q-card style="min-width: 380px; max-width: 480px; width: 100%" dark class="add-dialog">
        <q-card-section class="row items-center dialog-header">
          <q-icon name="mdi-sword-cross" color="primary" class="q-mr-sm" />
          <div class="text-subtitle1 text-cream">Ajouter un participant</div>
          <q-space />
          <q-btn flat round dense icon="close" color="grey-5" v-close-popup />
        </q-card-section>

        <q-separator dark />

        <q-card-section class="q-gutter-sm">
          <!-- Character selector -->
          <q-select
            v-model="addForm.selectedCharacterId"
            :options="characterOptions"
            option-value="value"
            option-label="label"
            emit-value
            map-options
            label="Personnage (optionnel)"
            dense outlined dark
            color="accent"
            clearable
            @update:model-value="onCharacterSelected"
          />

          <!-- Manual name if no character selected -->
          <q-input
            v-model="addForm.name"
            label="Nom *"
            dense outlined dark
            color="accent"
            autofocus
          />

          <q-input
            v-model.number="addForm.initiative"
            label="Jet d'initiative (d20)"
            type="number"
            dense outlined dark
            color="accent"
            :min="1"
            :max="30"
          />

          <div class="row q-gutter-sm">
            <q-input
              v-model.number="addForm.maxHp"
              label="PV max"
              type="number"
              dense outlined dark
              color="accent"
              class="col"
              :min="1"
              @update:model-value="syncCurrentHp"
            />
            <q-input
              v-model.number="addForm.currentHp"
              label="PV actuels"
              type="number"
              dense outlined dark
              color="accent"
              class="col"
              :min="0"
            />
          </div>

          <q-toggle
            v-model="addForm.hpVisible"
            label="PV visibles par les joueurs"
            color="accent"
            dense
          />
        </q-card-section>

        <q-card-actions align="right" class="dialog-footer">
          <q-btn flat label="Annuler" color="grey-6" v-close-popup />
          <q-btn
            color="primary"
            label="Ajouter"
            :loading="addSaving"
            :disable="!addForm.name.trim()"
            @click="onAddParticipant"
          />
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
import type { CombatParticipantDto } from 'src/interfaces/api/combat/combatParticipantDto';
import { api } from 'src/boot/axios';
import dialog from 'src/plugin/dialog';

defineProps<{ isMJ: boolean }>();

const combatStore = CombatStore();
const campaignStore = CampaignStore();
const characterStore = CharacterStore();

const apiBase = api.defaults.baseURL;

// Character image helper
function getCharacterImage(characterId: string): string | null {
  const character = characterStore.getCharacters.find((c) => c.id === characterId);
  if (!character?.mediaFileId) return null;
  return `${apiBase}/media/file/${character.mediaFileId}?thumbnail=true`;
}

// Avatar color based on first letter
const AVATAR_COLORS = [
  '#b3261e', '#e55b13', '#d18a47', '#c9a227', '#7da63f',
  '#2d7a6e', '#4a6b9a', '#7b4fa6', '#9a3d6e',
];
function avatarColor(name: string): string {
  const idx = name.charCodeAt(0) % AVATAR_COLORS.length;
  return AVATAR_COLORS[idx] ?? '#e55b13';
}

// HP bar style
function hpBarStyle(p: CombatParticipantDto) {
  const pct = p.maxHp > 0 ? Math.max(0, Math.min(1, p.currentHp / p.maxHp)) : 0;
  // green at full, red at zero
  const r = Math.round(179 - pct * (179 - 125));
  const g = Math.round(38 + pct * (166 - 38));
  const b = Math.round(30 + pct * (63 - 30));
  return {
    width: `${Math.round(pct * 100)}%`,
    background: `rgb(${r}, ${g}, ${b})`,
  };
}

// Combat actions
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
      await combatStore.endSession(
        campaignStore.currentCampaignId!,
        combatStore.session!.id,
      );
    },
    'Fin du combat...',
  );
}

async function onNextTurn() {
  if (!campaignStore.currentCampaignId || !combatStore.session) return;
  await combatStore.advanceTurn(campaignStore.currentCampaignId, combatStore.session.id);
}

async function onHpChange(participant: CombatParticipantDto, delta: number) {
  if (!campaignStore.currentCampaignId || !combatStore.session) return;
  const newHp = Math.max(0, Math.min(participant.maxHp, participant.currentHp + delta));
  await combatStore.updateParticipant(
    campaignStore.currentCampaignId,
    combatStore.session.id,
    participant.id,
    { currentHp: newHp },
  );
}

async function onRemoveParticipant(participantId: string) {
  if (!campaignStore.currentCampaignId || !combatStore.session) return;
  await combatStore.removeParticipant(
    campaignStore.currentCampaignId,
    combatStore.session.id,
    participantId,
  );
}

// Drag-to-reorder
let dragFromIndex: number | null = null;
function onDragStart(e: DragEvent, index: number) {
  dragFromIndex = index;
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = 'move';
  }
}
function onDragOver(e: DragEvent) {
  e.preventDefault();
}
async function onDrop(_e: DragEvent, toIndex: number) {
  if (dragFromIndex === null || dragFromIndex === toIndex) return;
  if (!campaignStore.currentCampaignId || !combatStore.session) return;

  const participants = [...combatStore.orderedParticipants];
  const from = participants[dragFromIndex];
  const to = participants[toIndex];
  if (!from || !to) return;

  // Swap orders
  const fromOrder = from.order;
  const toOrder = to.order;

  await Promise.all([
    combatStore.updateParticipant(
      campaignStore.currentCampaignId,
      combatStore.session.id,
      from.id,
      { order: toOrder },
    ),
    combatStore.updateParticipant(
      campaignStore.currentCampaignId,
      combatStore.session.id,
      to.id,
      { order: fromOrder },
    ),
  ]);

  dragFromIndex = null;
}

// Add participant dialog
const addDialogOpen = ref(false);
const addSaving = ref(false);
const addForm = ref({
  selectedCharacterId: null as string | null,
  name: '',
  initiative: 10,
  maxHp: 10,
  currentHp: 10,
  hpVisible: true,
});

const characterOptions = computed(() =>
  characterStore.getCharacters.map((c) => ({
    label: c.name ?? '(sans nom)',
    value: c.id,
  })),
);

function onCharacterSelected(characterId: string | null) {
  if (!characterId) return;
  const character = characterStore.getCharacters.find((c) => c.id === characterId);
  if (character?.name) {
    addForm.value.name = character.name;
  }
}

function syncCurrentHp() {
  addForm.value.currentHp = addForm.value.maxHp;
}

function openAddDialog() {
  addForm.value = {
    selectedCharacterId: null,
    name: '',
    initiative: 10,
    maxHp: 10,
    currentHp: 10,
    hpVisible: true,
  };
  addDialogOpen.value = true;
}

async function onAddParticipant() {
  if (!addForm.value.name.trim()) return;
  if (!campaignStore.currentCampaignId || !combatStore.session) return;
  addSaving.value = true;
  try {
    await combatStore.addParticipant(
      campaignStore.currentCampaignId,
      combatStore.session.id,
      {
        ...(addForm.value.selectedCharacterId ? { characterId: addForm.value.selectedCharacterId } : {}),
        name: addForm.value.name,
        initiative: addForm.value.initiative,
        maxHp: addForm.value.maxHp,
        currentHp: addForm.value.currentHp,
        hpVisible: addForm.value.hpVisible,
      },
    );
    addDialogOpen.value = false;
  } finally {
    addSaving.value = false;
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

.text-cream {
  color: #f0e4d2;
}

.text-muted {
  color: #9a8878;
}

.empty-state {
  flex: 1;
  color: #9a8878;
}

.participants-scroll {
  flex: 1;
  overflow-x: auto;
  overflow-y: hidden;
  padding: 12px 8px;

  &::-webkit-scrollbar {
    height: 4px;
  }
  &::-webkit-scrollbar-track {
    background: rgba(25, 15, 8, 0.4);
  }
  &::-webkit-scrollbar-thumb {
    background: rgba(229, 91, 19, 0.3);
    border-radius: 2px;
  }
}

.participants-row {
  display: flex;
  flex-direction: row;
  gap: 10px;
  min-height: 160px;
  align-items: flex-start;
}

.participant-card {
  position: relative;
  flex-shrink: 0;
  width: 100px;
  background: rgba(25, 15, 8, 0.7);
  border: 1px solid rgba(229, 91, 19, 0.15);
  border-radius: 8px;
  padding: 8px 6px 6px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  cursor: grab;
  transition: transform 150ms ease, box-shadow 200ms ease, border-color 200ms ease;

  &:hover {
    background: rgba(229, 91, 19, 0.05);
    border-color: rgba(229, 91, 19, 0.25);

    .mj-controls {
      opacity: 1;
    }
  }

  &--active {
    border-color: rgba(229, 91, 19, 0.7);
    box-shadow: 0 0 16px rgba(229, 91, 19, 0.6);
    transform: scale(1.05);

    .active-crown {
      display: flex;
    }
  }
}

.active-crown {
  display: none;
  position: absolute;
  top: -10px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(25, 15, 8, 0.9);
  border-radius: 50%;
  padding: 2px;
}

.portrait-wrapper {
  margin-top: 4px;
}

.avatar-letter {
  font-size: 1.2rem;
  font-weight: 700;
  color: #f0e4d2;
}

.participant-name {
  font-size: 0.72rem;
  font-weight: 600;
  width: 100%;
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #f0e4d2;
}

.init-badge {
  background: rgba(201, 162, 39, 0.2);
  border: 1px solid rgba(201, 162, 39, 0.5);
  color: #c9a227;
  font-size: 0.65rem;
  padding: 1px 5px;
  border-radius: 4px;
}

.hp-section {
  width: 100%;
}

.hp-bar-track {
  width: 100%;
  height: 5px;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 3px;
  overflow: hidden;
}

.hp-bar-fill {
  height: 100%;
  border-radius: 3px;
  transition: width 300ms ease, background 300ms ease;
}

.hp-text {
  text-align: center;
  color: #9a8878;
  font-size: 0.65rem;
  margin-top: 2px;
}

.mj-controls {
  display: flex;
  flex-direction: row;
  gap: 2px;
  justify-content: center;
  opacity: 0;
  transition: opacity 150ms ease;
  margin-top: 2px;
}

.no-participants {
  color: #9a8878;
  align-self: center;
}

// Dialog styles
.add-dialog {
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
</style>
