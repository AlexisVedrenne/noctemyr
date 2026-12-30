<!-- The map and everything drawn on it, from the bottom to the top. -->
<template>
  <GameRulerOverlay
    :rulerMode="rulerMode"
    :rulerSvgData="rulerSvgData"
    :rulerColor="rulerColor"
    :remoteRulerSvgData="remoteRulerSvgData"
    :currentStrokeSvgPoints="currentStrokeSvgPoints"
    :strokesSvgData="strokesSvgData"
  />

  <GameRoofOverlay
    v-if="buildMode && loadState === 'ready'"
    :roofs="stageRoofs"
    :active="roofMode"
    :selectedId="selectedRoofId"
    :dragPoints="roofDragPoints"
    :draft="roofDraft"
    :openEnds="roofOpenEnds"
    :hover="roofHover"
    :rect="roofRect"
    :pan="pan"
    :scale="scale"
  />

  <GameStatusOverlays
    v-if="loadState === 'ready'"
    :campaignStatus="campaignStatus"
    :isMJ="isMJ"
    :spawnTemplateName="spawningTemplateId ? (spawningTemplateName ?? '') : null"
    :pan="pan"
    :scale="scale"
    :gridSize="GRID_SIZE"
    :stageWidth="map.currentStage?.width ?? 0"
    :stageHeight="map.currentStage?.height ?? 0"
    :giveItemName="giveItemName"
    @spawnClick="onSpawnClick"
    @giveClick="onGiveClick"
  />

  <!-- Not a bare number: a v-if next to it gets the key 0 too, and Vue then stacked a second map. -->
  <PixiStage
    :key="`stage-${pixiGeneration}`"
    ref="pixiStageRef"
    :class="{ 'pixi-stage--lost': glContextLost }"
    :mapUrl="mapUrl"
    :mapWidth="MAP_WIDTH"
    :mapHeight="MAP_HEIGHT"
    :gridSize="GRID_SIZE"
    :showGrid="SHOW_GRID"
    :panX="pan.x"
    :panY="pan.y"
    :scale="scale"
    :ambientColor="lightProps.ambientColor"
    :ambientBrightness="lightProps.ambientBrightness"
    :ambientSaturation="lightProps.ambientSaturation"
    :tokens="tokens"
    :visibleTokenIds="visibleTokenIds"
    :selectedTokenId="tokenStore.selected.tokenId"
    :isMJ="isMJ"
    :currentUserId="currentUserId"
    :viewerTokens="viewerTokens"
    :fogEnabled="fogConfig.enabled"
    :pins="visiblePins"
    :isPreparation="buildMode"
    :pinDragOverride="pinDrag.active ? { pinId: pinDrag.pinId, x: pinDrag.x, y: pinDrag.y } : null"
    :hoveredPinId="hoveredPinId"
    :fogConfig="{
      fogEnabled: fogConfig.enabled,
      fogExplorationEnabled: fogConfig.explorationEnabled,
      fogUnexploredOpacity: fogConfig.unexploredOpacity,
      fogExploredOpacity: fogConfig.exploredOpacity,
      fogColorHex: fogConfig.colorHex,
    }"
    :visionShapes="visionShapes"
    :lightShapes="visibleLightShapes"
    :mapStageId="fogConfig.id"
    :walls="walls"
    :wallMode="wallMode"
    :wallAnchor="drawingAnchor"
    :wallPreviewPos="wallPreviewPos"
    :wallSnapTarget="wallSnapTarget"
    :selectedWallId="selectedWallId"
    :dayNightEnabled="dayNightEnabled"
    :timeOfDay="timeOfDay"
    :staticLights="staticLights"
    :weatherType="map.currentStage?.weatherType ?? 'none'"
    :weatherIntensity="map.currentStage?.weatherIntensity ?? 0.5"
    :weatherWindAngle="map.currentStage?.weatherWindAngle"
    :cloudDensity="map.currentStage?.cloudDensity ?? 0"
    :cloudSpeed="map.currentStage?.cloudSpeed ?? 0.5"
    :roofs="stageRoofs"
    :speakingTokenIds="speakingTokenIds"
    @thunder="onThunder"
    @stage-ready="onStageReady"
    @context-lost="onGlContextLost"
  />

  <StageLoadingOverlay :visible="stageLoading" />

  <GameLoadState
    v-if="loadScreen"
    :state="loadScreen"
    :isMJ="isMJ"
    :message="loadError"
    :retrying="loadState === 'loading'"
    @retry="retryLoad"
    @back="router.push({ name: 'campaign' })"
    @openScenes="activePanel = 'scenes'"
  />
  <GameConnectionBanner v-if="loadState === 'ready'" />

  <GameMapStage
    :stageStyle="mapStageStyle"
    :globalLightEnabled="lightProps.globalLightEnabled"
    :globalLightIntensity="lightProps.globalLightIntensity"
    :globalLightColor="lightProps.globalLightColor"
    :globalLightAngle="lightProps.globalLightAngle"
    @wheel="onWheel"
    @pointerdown="onPointerDownWrapped"
    @pointermove="onPointerMoveWrapped"
    @pointerup="onPointerUpWrapped"
    @drop="(e) => onDrop(e, snapToGrid, () => scale)"
    @click="onMapClick"
    @dblclick="onMapDblClick"
    @contextmenu.prevent="onMapContextMenu"
  >
    <div
      v-for="pin in radiusPins"
      :key="'radius-' + pin.id"
      class="pin-radius"
      :class="pin.triggerOnApproach ? 'pin-radius--approach' : 'pin-radius--click'"
      :style="{
        left: pin.posX + 'px',
        top: pin.posY + 'px',
        width: (2 * Math.max(pin.triggerRadius, 0.5) * GRID_SIZE) + 'px',
        height: (2 * Math.max(pin.triggerRadius, 0.5) * GRID_SIZE) + 'px',
      }"
    />
  </GameMapStage>

  <GameMapPings
    :pings="activePings"
    :charge="pingCharge"
    :holdMs="PING_HOLD_MS"
    :pan="pan"
    :scale="scale"
    :viewWidth="mapView.w"
    :viewHeight="mapView.h"
    @focus="focusPoint"
  />
  <GameLiveCursors v-if="showCursors" :cursors="liveCursors" :pan="pan" :scale="scale" />

  <GameCombatOverlays :tokens="tokens" :visibleTokenIds="visibleTokenIds" :pan="pan" :scale="scale" :gridSize="GRID_SIZE" />

  <!-- Spawn point marker — preparation only -->
  <div
    v-if="buildMode && map.currentStage"
    class="sg-mapbtn sg-mapbtn--square spawn-point-marker"
    :class="{ dragging: draggingSpawn }"
    role="img"
    :aria-label="t('game.overlay.spawnMarkerTooltip')"
    :style="{
      left: (pan.x + (tempSpawnX ?? map.currentStage.spawnPointX ?? 0) * scale) + 'px',
      top: (pan.y + (tempSpawnY ?? map.currentStage.spawnPointY ?? 0) * scale) + 'px',
    }"
    @pointerdown.stop="onSpawnPointerDown"
  >
    <q-icon name="mdi-map-marker-star" size="18px" />
    <q-tooltip class="sg-pop">{{ $t('game.overlay.spawnMarkerTooltip') }}</q-tooltip>
  </div>

  <PortalLayer
    :portals="visiblePortals"
    :isMJ="isMJ"
    :isPreparation="buildMode"
    :pan="pan"
    :scale="scale"
    :addingPortal="addingPortal"
    :portalDialog="portalDialog"
    :editingPortal="editingPortal"
    :draggingPortalId="draggingPortalId"
    :draggingPortalPos="draggingPortalPos"
    :portalForm="portalForm"
    :portalTargetOptions="portalTargetOptions"
    :portalReturnOptions="portalReturnOptions"
    :portalIconOptions="portalIconOptions"
    @portalClick="onPortalClick"
    @portalPointerDown="onPortalPointerDown"
    @deletePortal="onDeletePortal"
    @editPortal="onEditPortal"
    @portalPlacementClick="onPortalPlacementClick"
    @cancelPortalDialog="editingPortal = null; portalDialog = false"
    @confirmCreatePortal="onConfirmCreatePortal"
    @update:portalDialog="portalDialog = $event"
    @update:portalForm="(v) => Object.assign(portalForm, v)"
  />

  <GameLightMarkers
    v-if="isMJ && showLightIcons"
    :lights="staticLights"
    :pan="pan"
    :scale="scale"
    :placingLight="placingLight"
    @edit="onLightMarkerDblClick"
  />

  <GameDoorButtons
    :walls="walls"
    :viewerTokens="viewerTokens"
    :isMJ="isMJ"
    :campaignStatus="campaignStatus"
    :editing="buildMode"
    :pan="pan"
    :scale="scale"
    :gridSize="GRID_SIZE"
    @wallDblClick="onWallDblClick"
  />
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { MapStore } from 'src/stores/map';
import { TokenStore } from 'src/stores/token';
import { PING_HOLD_MS } from 'src/composables/map/usePingSystem';
import { injectGamePage } from 'src/composables/game/page/gamePageContext';
import GameMapStage from 'src/components/game/map/GameMapStage.vue';
import GameRulerOverlay from 'src/components/game/map/GameRulerOverlay.vue';
import GameRoofOverlay from 'src/components/game/map/GameRoofOverlay.vue';
import GameStatusOverlays from 'src/components/game/map/GameStatusOverlays.vue';
import GameCombatOverlays from 'src/components/game/map/GameCombatOverlays.vue';
import GameMapPings from 'src/components/game/map/GameMapPings.vue';
import GameLiveCursors from 'src/components/game/map/GameLiveCursors.vue';
import GameDoorButtons from 'src/components/game/map/GameDoorButtons.vue';
import GameLightMarkers from 'src/components/game/map/GameLightMarkers.vue';
import PortalLayer from 'src/components/game/map/PortalLayer.vue';
import PixiStage from 'src/components/game/map/PixiStage.vue';
import StageLoadingOverlay from 'src/components/game/hud/StageLoadingOverlay.vue';
import GameLoadState from 'src/components/game/hud/GameLoadState.vue';
import GameConnectionBanner from 'src/components/game/hud/GameConnectionBanner.vue';

const { t } = useI18n();
const router = useRouter();
const map = MapStore();
const tokenStore = TokenStore();
const {
  pixiStageRef, isMJ, currentUserId, loadState, buildMode, tokens, timeOfDay, radiusPins, activePanel, mapStageStyle,
  pixiGeneration, glContextLost, onGlContextLost, campaignStatus, MAP_WIDTH, MAP_HEIGHT, GRID_SIZE, SHOW_GRID, mapUrl,
  visiblePortals, lightProps, fogConfig, dayNightEnabled, staticLights, scale, pan, onWheel, mapView, focusPoint,
  snapToGrid, visionShapes, visibleLightShapes, visibleTokenIds, viewerTokens, onThunder, visiblePins, pinDrag,
  hoveredPinId, onDrop, speakingTokenIds, stageLoading, onStageReady, onPointerDownWrapped, onPointerMoveWrapped,
  onPointerUpWrapped, onMapClick, onMapDblClick, onMapContextMenu, onGiveClick, loadError, loadScreen, retryLoad,
  activePings, pingCharge, liveCursors, showCursors, spawningTemplateId, spawningTemplateName, draggingSpawn,
  tempSpawnX, tempSpawnY, onSpawnClick, onSpawnPointerDown, addingPortal, portalDialog, editingPortal,
  draggingPortalId, draggingPortalPos, portalForm, portalTargetOptions, portalReturnOptions, portalIconOptions,
  onPortalPlacementClick, onConfirmCreatePortal, onDeletePortal, onPortalPointerDown, onPortalClick, onEditPortal,
  wallMode, drawingAnchor, wallPreviewPos, selectedWallId, wallSnapTarget, roofMode, roofDraft, roofHover, roofRect, roofOpenEnds,
  selectedRoofId, roofDragPoints, stageRoofs, rulerMode, rulerColor, rulerSvgData, remoteRulerSvgData, strokesSvgData,
  currentStrokeSvgPoints, placingLight, showLightIcons, onLightMarkerDblClick, walls, giveItemName, onWallDblClick,
} = injectGamePage();
</script>

<style scoped lang="scss">
/* Lost WebGL context, until the new stage: nothing of the map shows (no fog = everything visible). */
.pixi-stage--lost { visibility: hidden; }
.spawn-point-marker {
  /* Look: .sg-mapbtn (seuil-game.css), green square like the mock-up */
  --mb-c: #4ADE80;
  cursor: grab;
  z-index: 500;

  &.dragging {
    cursor: grabbing;
    transform: translate(-50%, -50%) scale(1.15);
  }
}

.pin-radius {
  position: absolute;
  border-radius: 50%;
  transform: translate(-50%, -50%);
  pointer-events: none;

  &.pin-radius--approach {
    background: rgba(251, 146, 60, 0.09);
    border: 1.5px solid rgba(251, 146, 60, 0.75);
  }

  &.pin-radius--click {
    background: rgba(253, 200, 0, 0.07);
    border: 1.5px solid rgba(253, 200, 0, 0.7);
  }
}

/* Drawing on the map: same rule as in the page, for the elements of this section. */
.cursor-draw * {
  cursor: crosshair !important;
}
</style>
