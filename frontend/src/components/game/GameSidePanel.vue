<template>
  <q-dialog
    :model-value="modelValue"
    @update:model-value="emit('update:modelValue', $event)"
    position="right"
    seamless
    transition-show="slide-left"
    transition-hide="slide-right"
  >
    <q-card class="side-panel">
      <q-card-section class="row items-center justify-between">
        <div class="text-subtitle2">{{ panelTitle }}</div>
        <q-btn dense flat round icon="close" @click="emit('close')" />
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
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import GameScenesPanel from 'src/components/game/GameScenesPanel.vue';
import GameActorsPanel from 'src/components/game/GameActorsPanel.vue';
import GamePinsPanel from 'src/components/game/GamePinsPanel.vue';
import GameJournalPanel from 'src/components/game/GameJournalPanel.vue';
import GameCombatPanel from 'src/components/game/GameCombatPanel.vue';
import GameEncounterPanel from 'src/components/game/GameEncounterPanel.vue';

type Panel = 'scenes' | 'actors' | 'pins' | 'journal' | 'combat' | 'encounter' | 'packs' | 'inspector' | 'chat' | null;

defineProps<{
  modelValue: boolean;
  activePanel: Panel;
  panelTitle: string;
  isMJ: boolean;
  stageId: string;
}>();

const emit = defineEmits<{
  'update:modelValue': [v: boolean];
  close: [];
  startPlacingPin: [];
  startSpawning: [templateId: string];
}>();
</script>
