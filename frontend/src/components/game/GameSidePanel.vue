<template>
  <q-dialog
    :model-value="modelValue"
    @update:model-value="emit('update:modelValue', $event)"
    position="right"
    seamless
    transition-show="slide-left"
    transition-hide="slide-right"
  >
    <q-card :class="activePanel === 'chat' ? 'chat-panel' : 'side-panel'">
      <!-- Default header -->
      <q-card-section class="row items-center justify-between" v-if="activePanel !== 'chat'">
        <div class="text-subtitle2">{{ panelTitle }}</div>
        <q-btn dense flat round icon="close" @click="emit('close')" />
      </q-card-section>

      <!-- Chat header with dice shortcuts -->
      <q-card-section class="row items-center justify-between chat-header" v-else>
        <div class="row items-center q-gutter-sm">
          <q-icon name="chat" />
          <div class="text-subtitle2">Chat</div>
        </div>
        <div class="row items-center q-gutter-xs">
          <q-btn dense flat round icon="mdi-dice-d20" color="accent" @click="emit('quickRoll', '1d20', false)">
            <q-tooltip>Lancer 1d20</q-tooltip>
          </q-btn>
          <q-btn dense flat round icon="mdi-dice-6" color="accent" @click="emit('quickRoll', '1d6', false)">
            <q-tooltip>Lancer 1d6</q-tooltip>
          </q-btn>
          <q-btn dense flat round icon="mdi-eye-off" color="deep-purple-3" @click="emit('quickRoll', '1d20', true)">
            <q-tooltip>Jet secret 1d20 (visible uniquement par vous)</q-tooltip>
          </q-btn>
          <q-btn dense flat round icon="mdi-dice-multiple" color="accent">
            <q-tooltip>Formule personnalisée</q-tooltip>
            <q-menu anchor="bottom right" self="top right" :offset="[0, 4]" @hide="emit('resetCustomDice')">
              <div class="custom-dice-popup q-pa-md column q-gutter-sm">
                <div class="text-caption text-grey-4">Formule personnalisée</div>
                <div class="row items-center q-gutter-xs">
                  <q-input
                    :model-value="customDice.count"
                    @update:model-value="emit('updateCustomDice', 'count', $event)"
                    type="number" dense outlined dark
                    label="Nb dés" style="width: 68px"
                    :min="1" :max="100"
                  />
                  <span class="text-grey-3 text-weight-bold">d</span>
                  <q-input
                    :model-value="customDice.sides"
                    @update:model-value="emit('updateCustomDice', 'sides', $event)"
                    type="number" dense outlined dark
                    label="Faces" style="width: 68px"
                    :min="2" :max="1000"
                  />
                  <q-input
                    :model-value="customDice.modifier"
                    @update:model-value="emit('updateCustomDice', 'modifier', $event)"
                    type="number" dense outlined dark
                    label="±Mod" style="width: 68px"
                  />
                </div>
                <div class="text-caption text-grey-5">→ {{ customDiceFormula }}</div>
                <q-toggle
                  :model-value="customDice.secret"
                  @update:model-value="emit('updateCustomDice', 'secret', $event)"
                  dense color="deep-purple-3"
                  label="Jet secret"
                  class="text-caption text-grey-4"
                />
                <q-btn
                  :label="customDice.secret ? 'Lancer (secret)' : 'Lancer'"
                  :color="customDice.secret ? 'deep-purple-3' : 'deep-purple-5'"
                  dense unelevated
                  :disable="!customDiceValid"
                  @click="emit('rollCustomDice')"
                  v-close-popup
                />
              </div>
            </q-menu>
          </q-btn>
          <q-separator vertical spaced />
          <q-btn dense flat round icon="close" color="grey-5" @click="emit('close')" />
        </div>
      </q-card-section>
      <q-separator />

      <GameScenesPanel v-if="activePanel === 'scenes'" />
      <GameActorsPanel v-else-if="activePanel === 'actors'" />
      <GamePinsPanel
        v-else-if="activePanel === 'pins'"
        :stageId="stageId"
        :isMJ="isMJ"
        @startPlacingPin="emit('startPlacingPin')"
      />
      <GameJournalPanel v-else-if="activePanel === 'journal'" :isMJ="isMJ" />
      <GameCombatPanel v-else-if="activePanel === 'combat'" :isMJ="isMJ" :stageId="stageId || null" />
      <GameEncounterPanel
        v-else-if="activePanel === 'encounter'"
        :stageId="stageId || null"
        @startSpawning="emit('startSpawning', $event)"
      />
      <GameChatPanel v-else-if="activePanel === 'chat'" ref="chatRef" :isMJ="isMJ" />
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import GameScenesPanel from 'src/components/game/GameScenesPanel.vue';
import GameActorsPanel from 'src/components/game/GameActorsPanel.vue';
import GamePinsPanel from 'src/components/game/GamePinsPanel.vue';
import GameJournalPanel from 'src/components/game/GameJournalPanel.vue';
import GameCombatPanel from 'src/components/game/GameCombatPanel.vue';
import GameEncounterPanel from 'src/components/game/GameEncounterPanel.vue';
import GameChatPanel from 'src/components/game/GameChatPanel.vue';

type Panel = 'scenes' | 'actors' | 'pins' | 'journal' | 'combat' | 'encounter' | 'packs' | 'inspector' | 'chat' | null;

defineProps<{
  modelValue: boolean;
  activePanel: Panel;
  panelTitle: string;
  isMJ: boolean;
  stageId: string;
  customDice: { count: number; sides: number; modifier: number; secret: boolean };
  customDiceFormula: string;
  customDiceValid: boolean;
}>();

const emit = defineEmits<{
  'update:modelValue': [v: boolean];
  close: [];
  quickRoll: [formula: string, secret: boolean];
  resetCustomDice: [];
  updateCustomDice: [field: string, value: unknown];
  rollCustomDice: [];
  startPlacingPin: [];
  startSpawning: [templateId: string];
}>();

const chatRef = ref<InstanceType<typeof GameChatPanel> | null>(null);

function quickRoll(formula: string, secret?: boolean) {
  chatRef.value?.quickRoll(formula, secret);
}

defineExpose({ quickRoll });
</script>

<style scoped>
.custom-dice-popup {
  background: #1e293b;
  border-radius: 8px;
  min-width: 220px;
}
</style>
