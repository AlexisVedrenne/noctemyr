<template>
  <q-dialog
    :model-value="modelValue"
    @update:model-value="emit('update:modelValue', $event)"
    position="right"
    seamless
    class="game-side-dialog"
    transition-show="slide-left"
    transition-hide="slide-right"
  >
    <q-card class="side-panel">
      <div class="panel-accent-bar" />
      <q-card-section class="panel-header">
        <div class="panel-title">{{ panelTitle }}</div>
        <button type="button" class="panel-close" :aria-label="t('common.close')" @click="emit('close')">
          <q-icon name="mdi-close" size="16px" />
        </button>
      </q-card-section>
      <div class="panel-separator" />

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
      <GamePlaylistPanel v-else-if="activePanel === 'playlist'" :isMJ="isMJ" />
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import GameScenesPanel from 'src/components/game/GameScenesPanel.vue';
import GameActorsPanel from 'src/components/game/GameActorsPanel.vue';
import GamePinsPanel from 'src/components/game/GamePinsPanel.vue';
import GameJournalPanel from 'src/components/game/GameJournalPanel.vue';
import GameCombatPanel from 'src/components/game/GameCombatPanel.vue';
import GameEncounterPanel from 'src/components/game/GameEncounterPanel.vue';
import GamePlaylistPanel from 'src/components/game/GamePlaylistPanel.vue';

const { t } = useI18n();

type Panel = 'scenes' | 'actors' | 'pins' | 'journal' | 'combat' | 'encounter' | 'chat' | 'playlist' | null;

const props = defineProps<{
  modelValue: boolean;
  activePanel: Panel;
  isMJ: boolean;
  stageId: string;
}>();

const panelTitle = computed(() => {
  switch (props.activePanel) {
    case 'scenes': return t('game.panel.scenes');
    case 'actors': return t('game.panel.actors');
    case 'pins': return t('game.panel.pins');
    case 'journal': return t('game.panel.journal');
    case 'combat': return t('game.panel.combat');
    case 'encounter': return t('game.panel.encounter');
    case 'playlist': return t('game.panel.playlist');
    default: return '';
  }
});

const emit = defineEmits<{
  'update:modelValue': [v: boolean];
  close: [];
  startPlacingPin: [];
  startSpawning: [templateId: string];
}>();
</script>

<style scoped>
.side-panel {
  width: 320px;
  max-width: 94vw;
  /* below the 48 px toolbar, inside the dialog's 24 px padding: the bottom stays on screen */
  height: calc(100dvh - 48px - 24px);
  margin-top: 48px;
  display: flex;
  flex-direction: column;
  background: rgba(14, 12, 28, 0.92) !important;
  backdrop-filter: blur(20px) saturate(1.4);
  -webkit-backdrop-filter: blur(20px) saturate(1.4);
  border-left: 1px solid rgba(167, 139, 250, 0.16);
  border-radius: 0;
  box-shadow: -8px 0 32px rgba(0, 0, 0, 0.45);
  overflow: hidden;
}

.panel-accent-bar {
  height: 3px;
  background: linear-gradient(90deg, #6366F1 0%, #A78BFA 55%, #F59E0B 100%);
  flex-shrink: 0;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 14px 10px;
  flex-shrink: 0;
}

.panel-title {
  font-family: 'Gloock', serif;
  font-size: 15px;
  color: #EEF2FF;
}

.panel-close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: rgba(165, 180, 252, 0.45);
  cursor: pointer;
  transition: background 120ms, color 120ms;
}
.panel-close:hover {
  background: rgba(99, 102, 241, 0.15);
  color: #A5B4FC;
}

.panel-separator {
  height: 1px;
  background: rgba(167, 139, 250, 0.10);
  flex-shrink: 0;
}
</style>

<style>
/* Quasar (2.35, CSS anchor positioning in Chromium) mounts the menus of a seamless dialog in
   <body>, and Chromium refuses an anchor inside the dialog's fixed inner box: every menu opened
   from a panel (right-click on an actor, folder actions...) landed below the screen. Absolute
   gives the same box (the q-dialog parent already covers the screen) and a valid anchor. */
.game-side-dialog .q-dialog__inner {
  position: absolute;
}
</style>
