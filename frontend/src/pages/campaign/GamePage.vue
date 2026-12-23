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

      <PixiStage
        :key="pixiGeneration"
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

      <!-- Top centre, one column: turn order while a combat runs, then the GM's notices -->
      <TransitionGroup v-if="loadState === 'ready'" tag="div" name="sg-banner" class="sg-top-center sg-hud">
        <GameBossBars v-if="bossInCombat" key="bosses" :tokens="tokens" :isMJ="isMJ" />
        <GameInitiativeStrip v-if="combatStore.hasActiveSession" key="initiative" :isMJ="isMJ" :currentUserId="currentUserId" @focus="focusToken" @openCombat="activePanel = 'combat'" />
        <!-- Spawning an encounter / giving an item: the next click on the map, Escape or the button cancels -->
        <div v-if="spawningTemplateId" key="spawn" class="mode-banner mode-banner--action spawn-banner" role="status">
          <q-icon name="mdi-shield-sword" size="16px" />
          <span class="mode-banner-text">{{ t('game.spawn.banner', { name: spawningTemplateName ?? '', tokens: t('game.encounterPanel.tokenCount', spawningTokenCount) }) }}</span>
          <button type="button" class="mode-banner-cancel" @click.stop="cancelSpawning">{{ t('common.cancel') }}</button>
        </div>
        <div v-if="giveItemName !== null" key="give" class="mode-banner mode-banner--action give-banner" role="status">
          <q-icon name="mdi-account-arrow-right" size="16px" />
          <span class="mode-banner-text">{{ t('game.giveMode.banner', { item: giveItemName }) }}</span>
          <button type="button" class="mode-banner-cancel" @click.stop="cancelGive">{{ t('common.cancel') }}</button>
        </div>
        <!-- Placing a pin: the panel closed, say what to do -->
        <div v-if="isMJ && placingPin" key="pin" class="mode-banner" role="status">
          <q-icon name="mdi-map-marker-plus" size="16px" />
          {{ t('game.pinsPanel.placingBanner') }}
        </div>
        <div v-if="isMJ && addingPortal" key="portal" class="mode-banner" role="status">
          <q-icon name="mdi-stairs" size="16px" />
          {{ t('game.portal.placingBanner') }}
        </div>
        <!-- Drawing walls needs Ctrl: say it while a drawing mode is on -->
        <div v-if="isMJ && roofMode" key="roofs" class="mode-banner" role="status">
          <q-icon name="mdi-home-roof" size="16px" />
          {{ t('game.toolDock.roofBanner') }}
        </div>
        <div v-if="isMJ && wallMode && wallMode !== 'select'" key="walls" class="mode-banner" role="status">
          <q-icon name="mdi-keyboard-outline" size="16px" />
          {{ t('game.toolDock.drawBanner') }}
        </div>
        <!-- GM: a level without an image is a blank grid; say how to give it one -->
        <div v-if="isMJ && map.currentStage && !map.currentStage.mediaFileId" key="no-image" class="no-image-notice" role="status">
          <q-icon name="mdi-image-off-outline" size="16px" />
          <span>{{ t('game.scene.noImage') }}</span>
          <q-btn dense flat no-caps class="no-image-notice__btn" :label="t('game.scene.chooseImage')" @click="openCurrentStageConfig" />
        </div>
      </TransitionGroup>

      <!-- Bottom: party · selected token · map view -->
      <div v-if="loadState === 'ready'" class="sg-bottom sg-hud">
        <GameConnectedPlayersPanel
          :isMJ="isMJ"
          :speakingUserIds="speakingUserIds"
        />
        <div class="sg-bottom-fill">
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
    </div>

    <CharacterSheetDialog
      v-if="selectedToken?.character"
      v-model="sheetPanelOpen"
      :position="combatStore.hasActiveSession ? 'left' : 'standard'"
      :character="selectedToken.character"
      :token="selectedToken"
      :is-m-j="isMJ"
      :current-user-id="currentUserId"
      :campaign-characters="characterStore.getCharacters"
      :game-system-key="campaign.currentCampaign?.gameSystemKey ?? null"
      :campaign-id="campaign.currentCampaignId ?? null"
      :in-combat="combatStore.hasActiveSession"
      :is-my-turn="isSelectedTokenTurn"
      :target="combatTarget"
      :start-tab="sheetStartTab"
    />

    <TokenRadialMenu
      v-if="radialMenu.token"
      :token="radialMenu.token"
      :position="radialMenu.position"
      :isMJ="isMJ"
      :currentUserId="currentUserId"
      :definitions="conditionStore.definitions"
      :label="tokenLabel(radialMenu.token, tokens)"
      :inCombat="combatStore.hasActiveSession"
      :conditionsOnly="!!radialMenu.conditionsOnly"
      @close="radialMenu.token = null"
      @addCondition="onAddCondition"
      @removeCondition="onRemoveCondition"
      @deleteToken="onRadialDeleteToken"
      @openSheet="onRadialOpenSheet"
      @openWardrobe="onOpenWardrobe"
      @openCombat="() => { activePanel = 'combat'; }"
      @configure="onConfigureToken"
      @toggleTorch="(id) => void toggleTorch(tokens.find((tk) => tk.id === id))"
    />

    <WardrobePanel
      v-if="wardrobeState.token"
      :characterId="wardrobeState.token.character!.id"
      :position="wardrobeState.position"
      :currentSkinId="wardrobeState.token.character?.tokenMediaFileId ?? undefined"
      @close="wardrobeState.token = null"
      @skinSet="onWardrobeSkinSet"
    />

    <MapPinViewer
      v-model="pinViewerOpen"
      :pin="viewingPin"
      :isMJ="isMJ"
      :currentUserId="currentUserId"
      :campaignCharacters="characterStore.getCharacters"
      :selectedCharacterId="selectedTokenCharacter?.id ?? null"
    />

    <MapPinEditor
      v-if="map.currentStage?.id"
      v-model="pinEditorOpen"
      :stageId="map.currentStage.id"
      :pin="editingPin"
      v-bind="pendingPinPos ? { initialPos: pendingPinPos } : {}"
      @created="onPinCreated"
      @updated="onPinUpdated"
    />

    <LightSourceDialog
      v-if="map.currentStage?.id"
      v-model="lightEditorOpen"
      :stageId="map.currentStage.id"
      :light="editingLight"
      :gridSize="GRID_SIZE"
      v-bind="pendingLightPos ? { initialPos: pendingLightPos } : {}"
      @created="lightEditorOpen = false; placingLight = false"
      @updated="lightEditorOpen = false"
      @deleted="lightEditorOpen = false"
    />

    <LightBatchDialog
      v-if="map.currentStage?.id && map.currentMapId"
      v-model="lightBatchOpen"
      :mapId="map.currentMapId"
      :stageId="map.currentStage.id"
      :stages="map.sortedStages"
    />

    <WallSoundDialog
      v-model="wallSoundDialogOpen"
      :wall="wallSoundDialogWall"
      @updateSound="(wallId, preset) => { const stageId = map.currentStage?.id; if (stageId) void wallStore.updateWallSound(stageId, wallId, preset); }"
    />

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
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useGameView } from 'src/composables/game/useGameView';
import { fetchPlayerStageId, usePlayerStage } from 'src/composables/game/usePlayerStage';
import axios from 'axios';
import notify from 'src/plugin/notify';
import { apiErrorMessage } from 'src/plugin/apiError';
import { GameStore } from 'src/stores/game';
import { CampaignStore } from 'src/stores/campaign';
import { MapStore } from 'src/stores/map';
import { TokenStore } from 'src/stores/token';
import { CharacterStore } from 'src/stores/character';
import { CombatStore } from 'src/stores/combat';
import { EncounterStore } from 'src/stores/encounterTemplate';
import { ConditionStore } from 'src/stores/condition';
import { MapPinStore } from 'src/stores/mapPin';
import session from 'src/plugin/localStorage';
import { useGridSnap } from 'src/composables/map/useGridSnap';
import { useReducedMotion } from 'src/composables/ui/useReducedMotion';
import { usePanZoom } from 'src/composables/map/usePanZoom';
import { useVision } from 'src/composables/map/useVision';
import { useRealtimeTokens } from 'src/composables/realtime/useRealtimeTokens';
import { useRealtimeCampaign } from 'src/composables/realtime/useRealtimeCampaign';
import { useRealtimeStageUpdates } from 'src/composables/realtime/useRealtimeMapStages';
import { useRealtimeCombat } from 'src/composables/realtime/useRealtimeCombat';
import { useRealtimeJournal } from 'src/composables/realtime/useRealtimeJournal';
import { useRealtimeNotes } from 'src/composables/realtime/useRealtimeNotes';
import { usePingSystem, PING_HOLD_MS } from 'src/composables/map/usePingSystem';
import { useLiveCursors } from 'src/composables/map/useLiveCursors';
import { useSpawnSystem } from 'src/composables/map/useSpawnSystem';
import { usePortalManagement } from 'src/composables/map/usePortalManagement';
import { useWallEditor } from 'src/composables/map/useWallEditor';
import { useRoofEditor } from 'src/composables/map/useRoofEditor';
import { useRoofs } from 'src/composables/map/useRoofs';
import { useGiveMode } from 'src/composables/map/useGiveMode';
import { useRealtimeWalls } from 'src/composables/realtime/useRealtimeWalls';
import { useRealtimeLights } from 'src/composables/realtime/useRealtimeLights';
import { PlaylistStore } from 'src/stores/playlist';
import { WallStore } from 'src/stores/wall';
import { LightSourceStore } from 'src/stores/lightSource';
import { usePinInteraction } from 'src/composables/map/usePinInteraction';
import { useTokenInteraction } from 'src/composables/map/useTokenInteraction';
import { useGameKeyboard } from 'src/composables/game/useGameKeyboard';
import { useGameRealtimeHandlers } from 'src/composables/realtime/useGameRealtimeHandlers';
import { useChatToasts } from 'src/composables/game/useChatToasts';
import { useCampaignStatus } from 'src/composables/game/useCampaignStatus';
import { useSelectedTokenSheet } from 'src/composables/map/useSelectedTokenSheet';
import { useLightPlacement } from 'src/composables/map/useLightPlacement';
import { useSpeakingIndicators } from 'src/composables/audio/useSpeakingIndicators';
import { useGameAudio } from 'src/composables/audio/useGameAudio';
import { useRuler } from 'src/composables/map/useRuler';
import { useStageLifecycle } from 'src/composables/map/useStageLifecycle';
import { useMapInputRouter } from 'src/composables/map/useMapInputRouter';
import { useDoorSound } from 'src/composables/audio/useDoorSound';
import { realtime } from 'src/boot/realtime';
import { isPointSeenBy } from 'src/pixi/visionRaycasting';
import GameMapStage from 'src/components/game/map/GameMapStage.vue';
import GameRulerOverlay from 'src/components/game/map/GameRulerOverlay.vue';
import GameRoofOverlay from 'src/components/game/map/GameRoofOverlay.vue';
import GameStatusOverlays from 'src/components/game/map/GameStatusOverlays.vue';
import GameCombatOverlays from 'src/components/game/map/GameCombatOverlays.vue';
import GameMapPings from 'src/components/game/map/GameMapPings.vue';
import GameLiveCursors from 'src/components/game/map/GameLiveCursors.vue';
import GameDoorButtons from 'src/components/game/map/GameDoorButtons.vue';
import GameLightMarkers from 'src/components/game/map/GameLightMarkers.vue';
import GameToolbar from 'src/components/game/hud/GameToolbar.vue';
import GameToolDock from 'src/components/game/hud/GameToolDock.vue';
import 'src/css/seuil-game.css';
import GameSidebar from 'src/components/game/hud/GameSidebar.vue';
import GameTokenBar from 'src/components/game/hud/GameTokenBar.vue';
import GameInitiativeStrip from 'src/components/game/hud/GameInitiativeStrip.vue';
import GameBossBars from 'src/components/game/hud/GameBossBars.vue';
import { useTokenTorch } from 'src/composables/map/useTokenTorch';
import { bossTokensInCombat } from 'src/utils/bossTokens';
import GameShortcutsDialog from 'src/components/game/hud/GameShortcutsDialog.vue';
import { useHudShortcuts } from 'src/composables/game/useHudShortcuts';
import { useRulesWidth } from 'src/composables/game/useRulesWidth';
import { useQuasar } from 'quasar';
import { useCampaignPermissions } from 'src/composables/game/useCampaignPermissions';
import GameConnectedPlayersPanel from 'src/components/game/hud/GameConnectedPlayersPanel.vue';
import ChatMessageToast from 'src/components/game/chat/ChatMessageToast.vue';
import CharacterSheetDialog from 'src/components/game/sheet/CharacterSheetDialog.vue';
import PortalLayer from 'src/components/game/map/PortalLayer.vue';
import TokenRadialMenu from 'src/components/game/map/TokenRadialMenu.vue';
import CharacterConfigDialog from 'src/components/form/character/CharacterConfigDialog.vue';
import { tokenLabel } from 'src/utils/tokenLabel';
import WardrobePanel from 'src/components/game/sheet/WardrobePanel.vue';
import MapPinEditor from 'src/components/game/pins/MapPinEditor.vue';
import MapPinViewer from 'src/components/game/pins/MapPinViewer.vue';
import LightSourceDialog from 'src/components/game/lights/LightSourceDialog.vue';
import LightBatchDialog from 'src/components/game/lights/LightBatchDialog.vue';
import WallSoundDialog from 'src/components/game/map/WallSoundDialog.vue';
import PixiStage from 'src/components/game/map/PixiStage.vue';
import StageLoadingOverlay from 'src/components/game/hud/StageLoadingOverlay.vue';
import GameLoadState from 'src/components/game/hud/GameLoadState.vue';
import GameConnectionBanner from 'src/components/game/hud/GameConnectionBanner.vue';
import CampaignSettingsDialog from 'src/components/campaign/CampaignSettingsDialog.vue';
import MapStageConfigDialog from 'src/components/map/MapStageConfigDialog.vue';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import type { WallDto } from 'src/interfaces/api/map/wallDto';
import type { PixiStageApi } from 'src/composables/map/useTokenInteraction';

type Panel = 'scenes' | 'actors' | 'pins' | 'journal' | 'rules' | 'combat' | 'encounter' | 'chat' | 'playlist' | null;

// Refs
const pixiStageRef = ref<PixiStageApi | null>(null);

// Lost WebGL context: the map is hidden at once (nothing may show without its fog), then a new stage
// is built — as soon as the tab is visible again (a hidden tab may not get a context).
const pixiGeneration = ref(0);
const glContextLost = ref(false);
function rebuildPixiStage() {
  document.removeEventListener('visibilitychange', rebuildWhenVisible);
  glContextLost.value = false;
  pixiGeneration.value++;
}
function rebuildWhenVisible() {
  if (document.visibilityState === 'visible') rebuildPixiStage();
}
function onGlContextLost() {
  glContextLost.value = true;
  if (document.visibilityState === 'visible') rebuildPixiStage();
  else document.addEventListener('visibilitychange', rebuildWhenVisible);
}
onBeforeUnmount(() => document.removeEventListener('visibilitychange', rebuildWhenVisible));
const canvasContainerRef = ref<HTMLElement | null>(null);

// Stores
const game = GameStore();
const campaign = CampaignStore();
const map = MapStore();
const tokenStore = TokenStore();
const characterStore = CharacterStore();
const conditionStore = ConditionStore();
const combatStore = CombatStore();
const encounterStore = EncounterStore();
const pinStore = MapPinStore();
const wallStore = WallStore();
const lightSourceStore = LightSourceStore();
const playlistStore = PlaylistStore();

const { t } = useI18n();

// Route / router
const route = useRoute();
const router = useRouter();
// Phones and touch tablets open the companion (no map), unless this device chose the map.
const { wantsCompanion, choose: chooseView } = useGameView();
function openCompanion() {
  chooseView('companion');
  void router.replace({ name: 'gameCampaignMobile', params: { id: route.params.id } });
}
if (wantsCompanion.value) {
  void router.replace({ name: 'gameCampaignMobile', params: { id: route.params.id } });
}

// Identity
const isMJ = computed(() => campaign.myRole === 'Owner' || campaign.myRole === 'GameMaster');
const currentUserId = computed(() => session.getUser()?.id ?? null);

// Campaign status
// Loading: 'ready' once the campaign and the user's role are known; otherwise a full screen says why.
const loadState = ref<'loading' | 'ready' | 'error' | 'forbidden'>('loading');
const loadError = ref('');

// Campaign status (players get a toast on pause / resume)
const { campaignStatus, campaignStatusLabel, changeStatus } = useCampaignStatus({
  isMJ: () => isMJ.value,
  isReady: () => loadState.value === 'ready',
});
// GM's "prepare" mode (tool dock): building tools, editable portals / pins / spawn point.
// A campaign in preparation starts in it; the GM can prepare during a session too.
// (The raw status: `campaignStatus` reads "Preparation" until the campaign is loaded.)
const prepMode = ref(false);
watch(() => campaign.currentCampaign?.status, (s) => { if (s === 'Preparation') prepMode.value = true; }, { immediate: true });
const buildMode = computed(() => isMJ.value && prepMode.value);

// Map dimensions
const MAP_WIDTH = computed(() => map.mapWidth);
const MAP_HEIGHT = computed(() => map.mapHeight);
const GRID_SIZE = computed(() => map.gridSize);
const SHOW_GRID = computed(() => map.showGrid);
const mapUrl = computed(() => map.mapUrl);
// Interface hidden (button of the bar): the map alone.
const uiHidden = ref(false);
// Selected token bar: dice turned off for the players, tab the sheet opens on.
const { canRollDice } = useCampaignPermissions();
// Sets html.reduce-motion (system or profile setting) for the HUD's CSS, even when the game is opened directly.
useReducedMotion();
const sheetStartTab = ref<'sheet' | 'inventory'>('sheet');
// Turn order: a portrait selects its token and brings it to the centre.
function focusToken(tokenId: string) {
  const tok = tokens.value.find((x) => x.id === tokenId);
  // A token this user does not see stays hidden (no selection, no camera move).
  if (!tok || !visibleTokenIds.value.has(tokenId)) return;
  handleSelect(tokenId);
  const g = GRID_SIZE.value;
  const w = (tok.character?.tokenWidthCells ?? 1) * g;
  const h = (tok.character?.tokenHeightCells ?? 1) * g;
  focusPoint(tok.positionX + w / 2, tok.positionY + h / 2);
}
/** Width of the map left visible by an open side panel, in pixels. */
function visibleMapWidth(): number {
  const el = canvasContainerRef.value;
  let width = el?.clientWidth ?? window.innerWidth;
  const side = activePanel.value ? document.querySelector('.sg-sidebar') : null;
  if (el && side) width = Math.max(200, side.getBoundingClientRect().left - el.getBoundingClientRect().left);
  return width;
}
/** Centre the map on a point of the level, in the part left visible by an open side panel. */
function focusPoint(x: number, y: number) {
  const el = canvasContainerRef.value;
  smoothCenterOn(x, y, visibleMapWidth(), el?.clientHeight ?? window.innerHeight);
}
/**
 * A point of any level (GM, Pins panel): the GM's view goes to that level (the players stay
 * where they are), then centres on the point once the level is loaded and fitted.
 */
async function goToPoint(stageId: string, x: number, y: number) {
  if (map.currentStage?.id !== stageId) {
    const target = map.maps.find((m) => m.stages?.some((s) => s.id === stageId));
    const stage = target?.stages?.find((s) => s.id === stageId);
    if (!target || !stage) return;
    if (map.currentMapId !== target.id) map.setCurrentMap(target.id);
    map.currentStageLevel = stage.level ?? 0;
    // The level switch fits the view once loaded: centre after that.
    const started = Date.now();
    while ((stageLoading.value || map.currentStage?.id !== stageId) && Date.now() - started < 8000) {
      await new Promise((r) => setTimeout(r, 50));
    }
    await new Promise((r) => setTimeout(r, 120));
    if (map.currentStage?.id !== stageId) return;
  }
  focusPoint(x, y);
}
// Visible part of the map, left of the side rail (and of its panel): off-screen pings point to its edges.
const mapView = ref({ w: window.innerWidth, h: window.innerHeight });
function measureMapView() {
  const el = canvasContainerRef.value;
  let w = el?.clientWidth ?? window.innerWidth;
  const side = document.querySelector('.sg-sidebar')?.getBoundingClientRect();
  if (el && side && side.width > 0) w = Math.max(200, side.left - el.getBoundingClientRect().left);
  mapView.value = { w, h: el?.clientHeight ?? window.innerHeight };
}
let mapViewObserver: ResizeObserver | null = null;
let mapViewTimer: ReturnType<typeof setTimeout> | null = null;
onMounted(() => {
  measureMapView();
  if (canvasContainerRef.value && typeof ResizeObserver !== 'undefined') {
    mapViewObserver = new ResizeObserver(measureMapView);
    mapViewObserver.observe(canvasContainerRef.value);
  }
});
onBeforeUnmount(() => { mapViewObserver?.disconnect(); if (mapViewTimer) clearTimeout(mapViewTimer); });
// "?" and the bar's keyboard button: the shortcuts window.
const $q = useQuasar();
function openShortcuts() {
  $q.dialog({ component: GameShortcutsDialog, componentProps: { isMJ: isMJ.value } });
}
// "Fit" button of the map view: the whole level in the canvas.
function fitToView() {
  const el = canvasContainerRef.value;
  if (el) fitView(el.clientWidth, el.clientHeight);
}
const loadScreen = computed<'error' | 'forbidden' | 'noMap' | null>(() => {
  if (loadState.value === 'error' || loadState.value === 'forbidden') return loadState.value;
  if (loadState.value === 'ready' && !map.currentStage) return 'noMap';
  return null;
});

// Pan & zoom
const { scale, pan, stageStyle, onWheel, onPointerDown, onPointerMove, onPointerUp, zoomIn, zoomOut, fitView, centerOn, smoothCenterOn } =
  usePanZoom(() => MAP_WIDTH.value, () => MAP_HEIGHT.value);

// Grid snap
const { snapToGrid, clampToStage } = useGridSnap(
  () => GRID_SIZE.value,
  () => MAP_WIDTH.value,
  () => MAP_HEIGHT.value,
  () => campaign.tokenSnapEnabled,
);

// Tokens & vision
const tokens = computed(() => tokenStore.getTokensByStage(map.currentStage?.id));

const { visionShapes, visibleLightShapes, visibleTokenIds, viewerTokens } = useVision(
  () => tokens.value,
  () => isMJ.value,
  () => currentUserId.value,
  () => tokenStore.selected.tokenId,
  () => GRID_SIZE.value,
  () => walls.value,
);

const visiblePortals = computed(() => {
  const all = map.currentStage?.portals ?? [];
  if (isMJ.value) return all;
  const shapes = visionShapes.value;
  return all.filter((p) =>
    shapes.some((s) => {
      const dx = p.posX - s.cx;
      const dy = p.posY - s.cy;
      return dx * dx + dy * dy <= s.radius * s.radius;
    }),
  );
});

// Selected token, character sheet dialog, combat turn / target
const { selectedTokenCharacter, selectedToken, sheetPanelOpen, isSelectedTokenTurn, combatTarget } =
  useSelectedTokenSheet(() => tokens.value);

// Light & fog from stage
const lightProps = computed(() => {
  const s = map.currentStage;
  return {
    globalLightEnabled: s?.globalLightEnabled ?? false,
    globalLightIntensity: s?.globalLightIntensity ?? 1,
    globalLightColor: s?.globalLightColor ?? '#ffffff',
    globalLightAngle: s?.globalLightAngle ?? 45,
    ambientColor: s?.ambientColor ?? '#ffffff',
    ambientBrightness: s?.ambientBrightness ?? 1,
    ambientSaturation: s?.ambientSaturation ?? 1,
  };
});
const fogConfig = computed(() => {
  const s = map.currentStage;
  return {
    id: s?.id ?? '',
    enabled: !!s?.fogEnabled,
    explorationEnabled: !!s?.fogExplorationEnabled,
    unexploredOpacity: s?.fogUnexploredOpacity ?? 0.95,
    exploredOpacity: s?.fogExploredOpacity ?? 0.6,
    colorHex: s?.fogColorHex ?? '#000000',
    resolution: s?.fogResolution ?? 64,
  };
});

// Helper
function screenToWorld(clientX: number, clientY: number) {
  const rect = canvasContainerRef.value?.getBoundingClientRect();
  if (!rect) return { x: 0, y: 0 };
  return { x: (clientX - rect.left - pan.x) / scale.value, y: (clientY - rect.top - pan.y) / scale.value };
}

// suppress-next-click shared between pin and token drag
let suppressNextClick = false;
function setSuppressNextClick(v: boolean) { suppressNextClick = v; }

// Composables

// Pings (hold the button: gauge, then the ping in the sender's colour; Alt = alert, Shift (GM) = look here)
const { activePings, charge: pingCharge, receivePing, startPingTimer, updatePing, cancelPing } = usePingSystem({
  getStageId: () => map.currentStage?.id,
  getContainer: () => canvasContainerRef.value,
  screenToWorld,
  isMJ: () => isMJ.value,
  onFocus: (x, y) => focusPoint(x, y),
});
// The rail appears once the game is loaded: measure the visible part again for each new ping.
watch(() => activePings.value.length, (n, prev) => { if (n > prev) measureMapView(); });
// Live cursors of the other members on the level (P = show / hide them on this device)
const { cursors: liveCursors, showCursors, toggleCursors } = useLiveCursors({
  getStageId: () => map.currentStage?.id,
  getContainer: () => canvasContainerRef.value,
  screenToWorld,
});

const {
  spawningTemplateId, spawningTemplateName, spawningTokenCount, cancelSpawning,
  draggingSpawn, tempSpawnX, tempSpawnY, onStartSpawning, onSpawnClick, onSpawnPointerDown,
} = useSpawnSystem(() => pan, () => scale.value, () => canvasContainerRef.value);

const {
  addingPortal, portalDialog, editingPortal, draggingPortalId, draggingPortalPos, portalForm,
  portalTargetOptions, portalReturnOptions, portalIconOptions,
  onPortalPlacementClick, onConfirmCreatePortal, onDeletePortal, onPortalPointerDown, onPortalClick, onEditPortal,
} = usePortalManagement(
  () => pan,
  () => scale.value,
  () => isMJ.value,
  // Building: a click on a portal edits it, it does not cross it.
  () => (buildMode.value ? 'Preparation' : campaignStatus.value),
  () => canvasContainerRef.value,
);

const {
  wallMode, drawingAnchor, previewPos: wallPreviewPos,
  selectedWallId, wallSnapEnabled, snapTargetPos: wallSnapTarget,
  setWallMode, cancelDrawing: cancelWallDrawing, onWallMouseMove, onWallClick, onWallEscape,
  startWallDragSetup, deleteSelectedWall, toggleWallSnap, snapPoint: snapWallPoint,
} = useWallEditor(() => map.currentStage?.id, () => GRID_SIZE.value);

const { playDoorSound } = useDoorSound();

// Someone else opened / closed a door: the GM always hears it, a player only when the door is
// within the vision of their tokens (like the door buttons they can see).
useRealtimeWalls(() => map.currentStage?.id ?? null, {
  onDoorToggled: (wall, isOpening) => {
    const heard = isMJ.value
      || isPointSeenBy((wall.x1 + wall.x2) / 2, (wall.y1 + wall.y2) / 2, viewerTokens.value, walls.value, GRID_SIZE.value);
    if (heard) playDoorSound(wall.soundPreset, isOpening);
  },
});

const walls = computed(() => wallStore.getByStage(map.currentStage?.id ?? ''));

// Roofs: loaded for everyone (the weather does not fall under them), drawn by the GM ("prepare").
useRoofs(() => map.currentStage?.id ?? null);
const {
  active: roofMode, draft: roofDraft, hover: roofHover, rect: roofRect, selectedId: selectedRoofId,
  dragPoints: roofDragPoints, roofs: stageRoofs, escape: roofEscape, deleteSelected: deleteSelectedRoof,
} = useRoofEditor({
  container: () => canvasContainerRef.value,
  screenToWorld,
  getStageId: () => map.currentStage?.id ?? null,
  gridSize: () => GRID_SIZE.value,
  scale: () => scale.value,
  walls: () => walls.value,
});
/** One tool at a time: the Roof tool stops the others, and they stop it. */
function toggleRoofTool() {
  const on = !roofMode.value;
  onSelectHand();
  addingPortal.value = false;
  if (placingPin.value) cancelPlacingPin();
  roofMode.value = on;
}
const selectedWall = computed(() =>
  selectedWallId.value ? walls.value.find((w) => w.id === selectedWallId.value) ?? null : null,
);

const { giveModeState, cancelGive } = useGiveMode();
/** Item being given ("2 × Rope"), or null when give mode is off. */
const giveItemName = computed(() => {
  const g = giveModeState.value;
  if (!g) return null;
  return g.quantity > 1 ? `${g.quantity} × ${g.itemName}` : g.itemName;
});

// Ruler + drawing tools (mutual exclusion watchers registered here)
const {
  rulerMode, rulerColor, rulerSvgData, remoteRulerSvgData, setRemoteRuler,
  startRuler, moveRuler, endRuler, exitTool,
  drawingMode, isDrawing, startDrawing, continueDrawing, finishDrawing,
  spawnRemoteStroke, strokesSvgData, currentStrokeSvgPoints,
} = useRuler(() => pan, () => scale.value, () => GRID_SIZE.value, () => currentUserId.value);

function onSelectHand() {
  exitTool();
  wallMode.value = null;
  placingLight.value = false;
  roofMode.value = false;
}

// Wall sound dialog
const wallSoundDialogOpen = ref(false);
const wallSoundDialogWall = ref<WallDto | null>(null);

function onWallDblClick(wallId: string): void {
  const stageId = map.currentStage?.id;
  if (!stageId) return;
  const wall = wallStore.getByStage(stageId).find((w) => w.id === wallId);
  if (!wall || (wall.type !== 'door' && wall.type !== 'window')) return;
  wallSoundDialogWall.value = wall;
  wallSoundDialogOpen.value = true;
}

// Light placement
const { placingLight, showLightIcons, lightEditorOpen, editingLight, pendingLightPos, onToggleLightPlacement, onLightMarkerDblClick } =
  useLightPlacement();
/** "Animate the lights" window (lights flyout, GM). */
const lightBatchOpen = ref(false);

// DayNight
const timeOfDay = ref<number>(map.currentStage?.timeOfDay ?? 12);
watch(() => map.currentStage?.timeOfDay, (t) => { if (t !== undefined) timeOfDay.value = t; }, { immediate: true });
// The level too (not just the map): the bar's clock and the companion read it.
useRealtimeLights(() => map.currentStage?.id ?? null, (t) => {
  timeOfDay.value = t;
  if (map.currentStage) map.patchStageTimeOfDay(map.currentStage.id, t);
});
const dayNightEnabled = computed(() => map.currentStage?.dayNightEnabled ?? false);
const staticLights = computed(() => lightSourceStore.getByStage(map.currentStage?.id ?? ''));

// Audio: ambience, weather, playlist (watchers + PlaylistPlay/Stop handlers registered here)
const { onThunder, startStageAudio, resumePlaylist, stopAllAudio } = useGameAudio(() => isMJ.value);

const {
  visiblePins, placingPin, pinViewerOpen, pinEditorOpen, viewingPin, editingPin,
  pendingPinPos, pinDrag, hoveredPinId, hitTestPin, startPinDrag, checkPinProximity,
  onPinClick, onPinEdit, onPinCreated, onPinUpdated, cancelPlacingPin,
} = usePinInteraction(
  () => GRID_SIZE.value,
  () => isMJ.value,
  () => currentUserId.value,
  (x, y) => isPointSeenBy(x, y, viewerTokens.value, walls.value, GRID_SIZE.value),
  screenToWorld,
  () => map.currentStage?.id,
  setSuppressNextClick,
);

const radiusPins = computed(() => {
  if (!buildMode.value) return [];
  return visiblePins.value.filter((p) => p.triggerOnApproach || p.isClickable);
});

const {
  isOwnerOf, hitTestToken, startTokenDrag,
  handleSelect, handleDelete, onDrop,
  moveSelectedTokenBy, flushKeyboardMove,
} = useTokenInteraction(
  () => isMJ.value,
  () => currentUserId.value,
  () => tokens.value,
  () => visibleTokenIds.value,
  () => GRID_SIZE.value,
  snapToGrid,
  clampToStage,
  screenToWorld,
  pixiStageRef,
  checkPinProximity,
  setSuppressNextClick,
  () => walls.value,
  () => campaignStatus.value,
  () => campaign.tokenSnapEnabled,
  (x, y, wCells, hCells) => {
    const g = GRID_SIZE.value;
    const vw = canvasContainerRef.value?.clientWidth ?? window.innerWidth;
    const vh = canvasContainerRef.value?.clientHeight ?? window.innerHeight;
    smoothCenterOn(x + (wCells * g) / 2, y + (hCells * g) / 2, vw, vh);
  },
);

const { onKeyDown, onKeyUp } = useGameKeyboard(
  moveSelectedTokenBy,
  handleDelete,
  flushKeyboardMove,
  () => tokenStore.selected.tokenId,
  () => tokens.value,
  isOwnerOf,
  () => {
    if (spawningTemplateId.value) { cancelSpawning(); return; }
    if (giveModeState.value) { cancelGive(); return; }
    if (placingPin.value) { cancelPlacingPin(); return; }
    if (addingPortal.value) { addingPortal.value = false; return; }
    if (exitTool()) return;
    if (roofEscape()) return;
    if (wallMode.value) { onWallEscape(); return; }
    if (tokenStore.selected.tokenId) handleSmartDeselect();
  },
  () => {
    if (wallMode.value === 'select' && selectedWallId.value) {
      void deleteSelectedWall();
      return true;
    }
    if (roofMode.value && selectedRoofId.value) {
      void deleteSelectedRoof();
      return true;
    }
    return false;
  },
  () => isMJ.value || campaignStatus.value === 'Active',
);

// Speaking indicators + mic toggle
const {
  speakingUserIds, speakingTokenIds, onSpeakingChanged,
  toggleVoice,
} = useSpeakingIndicators();

useGameRealtimeHandlers(pixiStageRef, receivePing, setRemoteRuler, spawnRemoteStroke, onSpeakingChanged);

// Realtime subscriptions
useRealtimeTokens(() => map.currentStage?.id ?? null, tokenStore);
useRealtimeCampaign(() => campaign.currentCampaignId);
useRealtimeStageUpdates(() => map.currentStage?.id ?? null, map);
useRealtimeCombat(() => campaign.currentCampaignId);
useRealtimeJournal(() => campaign.currentCampaignId, () => isMJ.value);
useRealtimeNotes(() => campaign.currentCampaignId);

// Panel state
const activePanel = ref<Panel>(null);
// The side panel slides in / out, the interface is hidden / shown: measure once it is in place.
watch([activePanel, uiHidden], () => {
  if (mapViewTimer) clearTimeout(mapViewTimer);
  mapViewTimer = setTimeout(measureMapView, 320);
});
// The chat is one of the sidebar tabs.
const chatOpen = computed(() => activePanel.value === 'chat');

// Chat toasts + onMessageCreated handler (registered here, same setup position as before)
const { chatToasts, dismissChatToast } = useChatToasts(chatOpen);

function openPanel(p: Exclude<Panel, null>) {
  activePanel.value = activePanel.value === p ? null : p;
}
function closePanel() { activePanel.value = null; }

// Radial menu
// conditionsOnly: the token bar's "States" opens the list alone, without the ring of actions.
const radialMenu = ref<{ token: TokenDto | null; position: { x: number; y: number }; conditionsOnly?: boolean }>({
  token: null,
  position: { x: 0, y: 0 },
});
async function onAddCondition(tokenId: string, defId: string) {
  const stageId = map.currentStage?.id;
  if (!stageId) return;
  await tokenStore.addConditionToToken(stageId, tokenId, defId);
  const updated = tokenStore.tokensByStage[stageId]?.find((t) => t.id === tokenId);
  if (updated) radialMenu.value.token = updated;
}
async function onRemoveCondition(tokenId: string, conditionId: string) {
  const stageId = map.currentStage?.id;
  if (!stageId) return;
  await tokenStore.removeConditionFromToken(stageId, tokenId, conditionId);
  const updated = tokenStore.tokensByStage[stageId]?.find((t) => t.id === tokenId);
  if (updated) radialMenu.value.token = updated;
}
// Radial menu: delete (with confirmation, GM) and open the token's sheet.
async function onRadialDeleteToken(tokenId: string) {
  radialMenu.value.token = null;
  await handleDelete(tokenId);
}
function onRadialOpenSheet(tokenId: string, tab: 'sheet' | 'inventory' = 'sheet') {
  radialMenu.value.token = null;
  handleSelect(tokenId);
  sheetStartTab.value = tab;
  sheetPanelOpen.value = true;
}
/** GM: the settings of the token's character (radial menu, token bar). */
function onConfigureToken(tokenId: string) {
  const token = tokens.value.find((x) => x.id === tokenId);
  const id = token?.character?.id;
  const character = id ? characterStore.getCharacters.find((c) => c.id === id) : null;
  if (character) $q.dialog({ component: CharacterConfigDialog, componentProps: { character } });
}

// Wardrobe
const wardrobeState = ref<{ token: TokenDto | null; position: { x: number; y: number } }>({
  token: null,
  position: { x: 0, y: 0 },
});
function onOpenWardrobe(tokenId: string, position: { x: number; y: number }) {
  const stageId = map.currentStage?.id;
  if (!stageId) return;
  const token = tokenStore.tokensByStage[stageId]?.find((t) => t.id === tokenId) ?? null;
  wardrobeState.value = { token, position: { x: position.x + 64, y: position.y - 80 } };
}
function onWardrobeSkinSet() {
  wardrobeState.value.token = null;
}

// Torch: owner or GM
const { toggleTorch } = useTokenTorch();
// Boss bars: only while a boss character's token is in the running combat
const bossInCombat = computed(() => combatStore.hasActiveSession && bossTokensInCombat(combatStore.orderedParticipants, tokens.value).length > 0);

// Map stage style
const mapStageStyle = computed(() => ({
  ...stageStyle.value,
  cursor:
    wallMode.value === 'select' && isMJ.value
      ? 'default'
      : rulerMode.value || ((placingPin.value || wallMode.value || placingLight.value) && isMJ.value)
        ? 'crosshair'
        : '',
}));

const isFullscreen = ref(!!document.fullscreenElement);
function onFullscreenChange() { isFullscreen.value = !!document.fullscreenElement; }
function toggleFullscreen() {
  if (!document.fullscreenElement) {
    void document.documentElement.requestFullscreen();
  } else {
    void document.exitFullscreen();
  }
}

// Configuration of the level being looked at (from the "no image" notice).
function openCurrentStageConfig() {
  if (!map.currentStage) return;
  $q.dialog({ component: MapStageConfigDialog, componentProps: { stage: map.currentStage, idMap: map.currentMapId ?? undefined } });
}

// Campaign settings
function openCampaignSettings() {
  $q.dialog({ component: CampaignSettingsDialog, componentProps: {
    campaignId: campaign.currentCampaignId,
  } });
}

// Cancel in-progress wall drawing when Ctrl is released mid-draw
function onCtrlRelease(e: KeyboardEvent) {
  if (e.key !== 'Control' || !wallMode.value || wallMode.value === 'select') return;
  cancelWallDrawing();
  wallSnapTarget.value = null;
}

// Leaving "prepare": stop drawing walls, placing a portal or a light.
watch(buildMode, (on) => {
  if (on) return;
  if (wallMode.value) onWallEscape();
  addingPortal.value = false;
  roofMode.value = false;
  if (placingLight.value) onToggleLightPlacement();
});
// Another tool on: the Roof tool stops (registered here, after every tool's state exists).
watch(
  () => !!wallMode.value || rulerMode.value || drawingMode.value || placingLight.value || addingPortal.value || placingPin.value,
  (other) => { if (other) roofMode.value = false; },
);

// Stage lifecycle: loading overlay, stage switch watcher, StageSnapshot handler, auto-selection.
// Called here, where the stage-switch watcher was, to keep watcher registration order.
const { stageLoading, onStageReady, handleSmartDeselect, clearStageReadyTimeout } =
  useStageLifecycle(
    () => isMJ.value,
    () => currentUserId.value,
    () => canvasContainerRef.value,
    centerOn,
    fitView,
  );

// Map input router (pointer down/move/up, click, dblclick, contextmenu, give click)
const {
  onPointerDownWrapped, onPointerMoveWrapped, onPointerUpWrapped,
  onMapClick, onMapDblClick, onMapContextMenu, onGiveClick,
} = useMapInputRouter({
  onPointerDown, onPointerMove, onPointerUp,
  rulerMode, rulerColor, startRuler, moveRuler, endRuler,
  drawingMode, isDrawing, startDrawing, continueDrawing, finishDrawing,
  wallMode, selectedWallId, onWallClick, onWallMouseMove, startWallDragSetup, snapWallPoint,
  hitTestPin, startPinDrag, onPinClick, onPinEdit,
  placingPin, editingPin, pendingPinPos, pinEditorOpen, hoveredPinId,
  hitTestToken, isOwnerOf, startTokenDrag, handleSelect, handleSmartDeselect,
  startPingTimer, updatePing, cancelPing,
  placingLight, editingLight, pendingLightPos, lightEditorOpen,
  giveModeState, cancelGive, sheetPanelOpen,
  isMJ, currentUserId, screenToWorld, setSuppressNextClick,
  consumeSuppressedClick: () => {
    if (suppressNextClick) { suppressNextClick = false; return true; }
    return false;
  },
  radialMenu, pixiStageRef,
});

// Back from a connection loss (or a late first connection): reload what realtime events may have
// changed meanwhile. The GM keeps the stage they were looking at.
watch(realtime.resyncs, async () => {
  const id = campaign.currentCampaignId;
  if (!id || loadState.value !== 'ready') return;
  // A player goes back to their own level (same rule as when the page opens), in one view change.
  const playerStageId = isMJ.value ? null : await fetchPlayerStageId(id);
  await game.resync(id, isMJ.value, playerStageId);
  const stageId = map.currentStage?.id;
  if (stageId) {
    void realtime.requestStageSnapshot(stageId);
    await pinStore.fetchByStage(stageId);
  }
  notify.infoNotify(t('game.connection.restored'));
});

// Player: their own level at opening (`usePlayerStage`); the GM keeps the active stage.
const { restorePlayerStage: restoreOwnStage, rememberPlayerStage } = usePlayerStage();
async function restorePlayerStage(id: string) {
  if (!isMJ.value) await restoreOwnStage(id);
}

/** Loads the campaign; on failure the page shows why (with "Retry" when it can help). */
async function loadCampaign(id: string): Promise<boolean> {
  loadState.value = 'loading';
  try {
    await game.init(id);
    return true;
  } catch (error) {
    const status = axios.isAxiosError(error) ? error.response?.status : undefined;
    loadState.value = status === 403 || status === 404 ? 'forbidden' : 'error';
    loadError.value = apiErrorMessage(error);
    return false;
  }
}

async function enterGame(id: string) {
  // 1. Campaign data (maps, stages, characters…), then the audio of the stage shown.
  if (!(await loadCampaign(id))) return;
  const initialStage = map.currentStage;
  if (initialStage) startStageAudio(initialStage);
  void resumePlaylist(id);

  // 2. Role, combat, encounters, condition definitions.
  if (campaign.currentCampaignId) {
    await campaign.fetchMyRole(campaign.currentCampaignId);
    await combatStore.fetchActive(campaign.currentCampaignId);
    // Encounter templates are GM-only (the endpoint refuses players); the role is known at this point.
    if (isMJ.value) await encounterStore.fetchByCampaign(campaign.currentCampaignId);
  }
  if (!conditionStore.loaded) await conditionStore.fetchDefinitions();
  loadState.value = 'ready';

  // 3. Player: restore the stage of their token, then start remembering it (order matters).
  await restorePlayerStage(id);
  rememberPlayerStage(id);

  // 4. Realtime (handlers are already registered at setup by useGameRealtimeHandlers).
  try {
    await realtime.start();
  } catch (e) {
    console.warn('[Realtime] start failed', e);
  }

  // 5. Initial stage content: tokens/walls/lights via snapshot, pins via REST.
  const stageId = map.currentStage?.id;
  if (stageId) {
    void realtime.requestStageSnapshot(stageId);
    await pinStore.fetchByStage(stageId);
  }
}

function retryLoad() {
  void enterGame(route.params.id as string);
}

onMounted(async () => {
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('keyup', onCtrlRelease);
  document.addEventListener('fullscreenchange', onFullscreenChange);
  await enterGame(route.params.id as string);
});

onBeforeUnmount(() => {
  clearStageReadyTimeout();
  window.removeEventListener('keydown', onKeyDown);
  window.removeEventListener('keyup', onKeyUp);
  window.removeEventListener('keyup', onCtrlRelease);
  document.removeEventListener('fullscreenchange', onFullscreenChange);
  campaign.clearConnectedUsers();
  combatStore.reset();
  encounterStore.reset();
  stopAllAudio();
  playlistStore.clear();
});

// Rules panel widened: the whole HUD follows (--sg-panel), not only the panel.
const { wide: rulesWide } = useRulesWidth();

// HUD shortcuts (single keys, ignored while typing): see the "?" window.
useHudShortcuts(() => isMJ.value, (action) => {
  switch (action) {
    case 'hand': onSelectHand(); break;
    case 'ruler': rulerMode.value = !rulerMode.value; break;
    case 'draw': drawingMode.value = !drawingMode.value; break;
    case 'chat': openPanel('chat'); break;
    case 'actors': openPanel('actors'); break;
    case 'combat': openPanel('combat'); break;
    case 'journal': openPanel('journal'); break;
    case 'rules': openPanel('rules'); break;
    case 'maps': openPanel('scenes'); break;
    case 'encounters': openPanel('encounter'); break;
    case 'play': prepMode.value = false; break;
    case 'prep': prepMode.value = true; break;
    case 'hideUi': uiHidden.value = !uiHidden.value; break;
    case 'cursors': toggleCursors(); break;
    case 'voice': toggleVoice(); break;
    case 'torch': if (selectedToken.value && (isMJ.value || selectedToken.value.character?.owner?.id === currentUserId.value)) void toggleTorch(selectedToken.value); break;
    case 'help': openShortcuts(); break;
  }
});
</script>

<style scoped lang="scss">
/* Lost WebGL context, until the new stage: nothing of the map shows (no fog = everything visible). */
.pixi-stage--lost { visibility: hidden; }
.no-image-notice {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 4px 4px 4px 12px;
  border-radius: 8px;
  border: 1px solid var(--line);
  background: var(--sg-surface);
  color: var(--ink-muted);
  font-size: 0.8125rem;

  &__btn { color: var(--gold) !important; font-family: var(--font-display); }
}

.sg-show-ui {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 3001;
  background: var(--sg-surface);
  border: 1px solid var(--line);
}

/* In the top centre column (.sg-top-center) */
.mode-banner {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  border-radius: 8px;
  border: 1px solid var(--line);
  background: var(--sg-surface);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.5);
  color: var(--ink);
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  pointer-events: none;
  white-space: nowrap;
  .q-icon { color: var(--gold); flex-shrink: 0; }
}
/* Banner with a Cancel button (spawn, give) */
.mode-banner--action {
  max-width: 100%;
  padding: 6px 6px 6px 14px;
  gap: 10px;
  pointer-events: auto;
}
.mode-banner-text { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.mode-banner-cancel {
  height: 32px;
  flex-shrink: 0;
  padding: 0 12px;
  border: 1px solid var(--line-soft);
  border-radius: 4px;
  background: var(--night-0);
  color: var(--ink);
  font: inherit;
  cursor: pointer;
  &:hover { border-color: var(--gold); }
  &:focus-visible { outline: none; box-shadow: var(--sg-focus); }
}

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

// ── Drawing tool ──────────────────────────────────────────────────────
.cursor-draw,
.cursor-draw * {
  cursor: crosshair !important;
}

</style>
