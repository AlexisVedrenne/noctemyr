<!-- Around the map: notices, party, selected token, zoom, side rail and its panel. -->
<template>
  <GameNotices />

  <!-- Bottom: party · selected token · map view -->
  <div v-if="loadState === 'ready'" class="sg-bottom sg-hud">
    <GameConnectedPlayersPanel
      :isMJ="isMJ"
      :speakingUserIds="speakingUserIds"
    />
    <div class="sg-bottom-fill">
      <QuickBar :quick="quick" />
      <GameTokenBar
        :token="selectedToken"
        :stageTokens="tokens"
        :isMJ="isMJ"
        :currentUserId="currentUserId"
        :inCombat="combatStore.hasActiveSession"
        :diceOff="!isMJ && !canRollDice()"
        @openSheet="(tab) => { sheetStartTab = tab; sheetPanelOpen = true; }"
        @openConditions="(pos) => { if (selectedToken) radialMenu = { token: selectedToken, position: pos, conditionsOnly: true }; }"
        @openWardrobe="(pos) => { if (selectedToken) onOpenWardrobe(selectedToken.id, pos); }"
        @toggleTorch="() => void toggleTorch(selectedToken)"
        @openCombat="activePanel = 'combat'"
        @remove="() => { if (selectedToken) void handleDelete(selectedToken.id); }"
        @configure="() => { if (selectedToken) onConfigureToken(selectedToken.id); }"
      />
    </div>
    <div class="sg-mapctl sg-surface" role="group" :aria-label="t('game.zoom.label')">
      <button type="button" class="sg-btn sg-btn--sm" :aria-label="t('game.zoom.in')" @click="zoomIn">
        <q-icon name="mdi-plus" size="18px" />
        <q-tooltip class="sg-pop" anchor="center left" self="center right" :offset="[8, 0]">{{ t('game.zoom.in') }}</q-tooltip>
      </button>
      <span class="sg-zoom-pct">{{ Math.round(scale * 100) }} %</span>
      <button type="button" class="sg-btn sg-btn--sm" :aria-label="t('game.zoom.out')" @click="zoomOut">
        <q-icon name="mdi-minus" size="18px" />
        <q-tooltip class="sg-pop" anchor="center left" self="center right" :offset="[8, 0]">{{ t('game.zoom.out') }}</q-tooltip>
      </button>
      <button type="button" class="sg-btn sg-btn--sm" :aria-label="t('game.zoom.fit')" @click="fitToView">
        <q-icon name="mdi-fit-to-screen-outline" size="18px" />
        <q-tooltip class="sg-pop" anchor="center left" self="center right" :offset="[8, 0]">{{ t('game.zoom.fit') }}</q-tooltip>
      </button>
    </div>
  </div>

  <!-- Right: fixed tab rail + the open panel (the chat is a tab) -->
  <GameSidebar
    v-if="loadState === 'ready'"
    class="sg-hud"
    :activePanel="activePanel"
    :isMJ="isMJ"
    :stageId="map.currentStage?.id ?? ''"
    :chatBadge="chatToasts.length"
    :spawningId="spawningTemplateId"
    @select="openPanel"
    @close="closePanel"
    @startPlacingPin="placingPin = true; closePanel()"
    @startSpawning="onStartSpawning"
    @cancelSpawning="cancelSpawning"
    @focus="focusToken"
    @focusPoint="focusPoint"
    @goToPoint="goToPoint"
  />
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { MapStore } from 'src/stores/map';
import { CombatStore } from 'src/stores/combat';
import { injectGamePage } from 'src/composables/game/page/gamePageContext';
import GameSidebar from 'src/components/game/hud/GameSidebar.vue';
import GameTokenBar from 'src/components/game/hud/GameTokenBar.vue';
import GameConnectedPlayersPanel from 'src/components/game/hud/GameConnectedPlayersPanel.vue';
import QuickBar from 'src/components/game/quick/QuickBar.vue';
import GameNotices from 'src/components/game/page/GameNotices.vue';

const { t } = useI18n();
const map = MapStore();
const combatStore = CombatStore();
const {
  isMJ, currentUserId, loadState, sheetStartTab, tokens, activePanel, openPanel, closePanel, canRollDice, scale,
  zoomIn, zoomOut, focusToken, focusPoint, goToPoint, fitToView, selectedToken, sheetPanelOpen, placingPin,
  handleDelete, speakingUserIds, chatToasts, toggleTorch, spawningTemplateId, cancelSpawning, onStartSpawning,
  radialMenu, onConfigureToken, onOpenWardrobe, quick,
} = injectGamePage();
</script>

<style scoped lang="scss">
/* Drawing on the map: same rule as in the page, for the elements of this section. */
.cursor-draw * {
  cursor: crosshair !important;
}
</style>
