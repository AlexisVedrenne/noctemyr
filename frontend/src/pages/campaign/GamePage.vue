<template>
  <q-page
    class="game-page seuil-game"
    :class="{
      'sg-ui-hidden': uiHidden,
      'sg-panel-open': !!activePanel,
      'sg-combat': combatStore.hasActiveSession,
      'sg-sheet-left': sheetPanelOpen && combatStore.hasActiveSession && !!selectedToken?.character,
    }"
    :style="activePanel === 'rules' && rulesWide ? { '--sg-panel': 'max(372px, min(680px, calc(100vw - 480px)))' } : undefined"
  >
    <GameToolbar
      class="sg-hud"
      :campaignName="campaign.currentCampaign?.name ?? ''"
      :isMJ="isMJ"
      :status="campaignStatus"
      :statusLabel="campaignStatusLabel"
      :ready="loadState === 'ready'"
      :isFullscreen="isFullscreen"
      :dayNightEnabled="dayNightEnabled"
      :prepMode="buildMode"
      :showCursors="showCursors"
      @toggleCursors="toggleCursors"
      @setPrepMode="prepMode = $event"
      @toggleUi="uiHidden = !uiHidden"
      @shortcuts="openShortcuts"
      @back="router.push({ name: 'campaign' })"
      @changeStatus="changeStatus"
      @openPanel="openPanel"
      @openSettings="openCampaignSettings"
      @toggleFullscreen="toggleFullscreen"
      @companion="openCompanion"
    />

    <div class="canvas-container" ref="canvasContainerRef" :class="{ 'cursor-draw': drawingMode || roofMode }">
      <div class="left-dock-group sg-hud">
        <GameToolDock
          :isMJ="isMJ"
          :prepMode="buildMode"
          :addingPortal="addingPortal"
          :placingPin="placingPin"
          :wallMode="wallMode"
          :wallSnapEnabled="wallSnapEnabled"
          :placingLight="placingLight"
          :showLightIcons="showLightIcons"
          :rulerMode="rulerMode"
          :drawingMode="drawingMode"
          :selectedWall="selectedWall"
          :roofMode="roofMode"
          @toggleRoof="toggleRoofTool"
          @togglePortal="addingPortal = !addingPortal"
          @startPlacingPin="placingPin = true; closePanel()"
          @setWallMode="setWallMode"
          @toggleWallSnap="toggleWallSnap"
          @toggleLightPlacement="onToggleLightPlacement"
          @toggleLightIcons="showLightIcons = !showLightIcons"
          @animateLights="lightBatchOpen = true"
          @toggleRuler="rulerMode = !rulerMode"
          @toggleDrawing="drawingMode = !drawingMode"
          @selectHand="onSelectHand"
          @updateWallSound="(wallId, preset) => { const stageId = map.currentStage?.id; if (stageId) void wallStore.updateWallSound(stageId, wallId, preset); }"
        />
      </div>

      <GameMapLayers />
      <GameHud />
    </div>

    <GameWindows />

    <ChatMessageToast
      :toasts="chatToasts"
      :panelOpen="!!activePanel"
      :combat="combatStore.hasActiveSession"
      @open="activePanel = 'chat'"
      @dismiss="dismissChatToast"
    />

    <button v-if="uiHidden" type="button" class="sg-btn sg-show-ui" :aria-label="t('game.toolbar.showUi')" @click="uiHidden = false">
      <q-icon name="mdi-eye-outline" size="20px" />
    </button>
  </q-page>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { MapStore } from 'src/stores/map';
import { CampaignStore } from 'src/stores/campaign';
import { CombatStore } from 'src/stores/combat';
import { WallStore } from 'src/stores/wall';
import { provideGamePage } from 'src/composables/game/page/gamePageContext';
import { useGamePage } from 'src/composables/game/page/useGamePage';
import GameToolbar from 'src/components/game/hud/GameToolbar.vue';
import GameToolDock from 'src/components/game/hud/GameToolDock.vue';
import ChatMessageToast from 'src/components/game/chat/ChatMessageToast.vue';
import GameWindows from 'src/components/game/page/GameWindows.vue';
import GameHud from 'src/components/game/page/GameHud.vue';
import GameMapLayers from 'src/components/game/page/GameMapLayers.vue';
import 'src/css/seuil-game.css';

const state = useGamePage();
provideGamePage(state);
const { t } = useI18n();
const router = useRouter();
const map = MapStore();
const campaign = CampaignStore();
const combatStore = CombatStore();
const wallStore = WallStore();
const {
  canvasContainerRef, openCompanion, isMJ, loadState, prepMode, buildMode, uiHidden, activePanel, openPanel,
  closePanel, campaignStatus, campaignStatusLabel, changeStatus, dayNightEnabled, openShortcuts, openCampaignSettings,
  selectedToken, sheetPanelOpen, placingPin, chatToasts, dismissChatToast, isFullscreen, toggleFullscreen, rulesWide,
  showCursors, toggleCursors, addingPortal, wallMode, wallSnapEnabled, setWallMode, toggleWallSnap, roofMode,
  rulerMode, drawingMode, placingLight, showLightIcons, onToggleLightPlacement, selectedWall, lightBatchOpen,
  toggleRoofTool, onSelectHand,
} = state;
</script>

<style scoped lang="scss">
.sg-show-ui {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 3001;
  background: var(--sg-surface);
  border: 1px solid var(--line);
}

// ── Drawing tool ──────────────────────────────────────────────────────
.cursor-draw,
.cursor-draw * {
  cursor: crosshair !important;
}

</style>
