import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import { useRoute } from 'vue-router';
import { CampaignStore } from 'src/stores/campaign';
import { MapStore } from 'src/stores/map';
import { TokenStore } from 'src/stores/token';
import { CombatStore } from 'src/stores/combat';
import { EncounterStore } from 'src/stores/encounterTemplate';
import { useGridSnap } from 'src/composables/map/useGridSnap';
import { useReducedMotion } from 'src/composables/ui/useReducedMotion';
import { useVision } from 'src/composables/map/useVision';
import { PlaylistStore } from 'src/stores/playlist';
import { usePinInteraction } from 'src/composables/map/usePinInteraction';
import { useTokenInteraction } from 'src/composables/map/useTokenInteraction';
import { useGameKeyboard } from 'src/composables/game/useGameKeyboard';
import { useGameRealtimeHandlers } from 'src/composables/realtime/useGameRealtimeHandlers';
import { useChatToasts } from 'src/composables/game/useChatToasts';
import { useSelectedTokenSheet } from 'src/composables/map/useSelectedTokenSheet';
import { useSpeakingIndicators } from 'src/composables/audio/useSpeakingIndicators';
import { useGameAudio } from 'src/composables/audio/useGameAudio';
import { useStageLifecycle } from 'src/composables/map/useStageLifecycle';
import { useMapInputRouter } from 'src/composables/map/useMapInputRouter';
import { isPointSeenBy } from 'src/pixi/visionRaycasting';
import { useTokenTorch } from 'src/composables/map/useTokenTorch';
import { useBossesInCombat } from 'src/composables/game/useBossesInCombat';
import { useRulesWidth } from 'src/composables/game/useRulesWidth';
import { useCampaignPermissions } from 'src/composables/game/useCampaignPermissions';
import type { PixiStageApi } from 'src/composables/map/useTokenInteraction';
import { useFullscreen } from './useFullscreen';
import { useGameDialogs } from './useGameDialogs';
import { useGameEntry } from './useGameEntry';
import { useGameSession } from './useGameSession';
import { useGameSubscriptions } from './useGameSubscriptions';
import { useHudActions } from './useHudActions';
import { useQuickActions } from 'src/composables/game/useQuickActions';
import { useQuickSubject } from 'src/composables/game/useQuickSubject';
import { useMapCamera } from './useMapCamera';
import { useMapTools } from './useMapTools';
import { usePixiRecovery } from './usePixiRecovery';
import { useStageDisplay } from './useStageDisplay';
import { useTimeOfDay } from './useTimeOfDay';
import { useTokenMenus } from './useTokenMenus';
import type { Panel } from './types';

/**
 * All the state of the game page, shared with its sections (`provideGamePage`).
 * **The order of the calls counts**: each composable registers its watchers, hooks and realtime handlers when
 * called. Read documents/refactor-gamepage.md before moving one.
 */
export function useGamePage() {
  const pixiStageRef = ref<PixiStageApi | null>(null);

  const { pixiGeneration, glContextLost, onGlContextLost } = usePixiRecovery();
  const canvasContainerRef = ref<HTMLElement | null>(null);

  const campaign = CampaignStore();
  const map = MapStore();
  const tokenStore = TokenStore();
  const combatStore = CombatStore();
  const encounterStore = EncounterStore();
  const playlistStore = PlaylistStore();
  const route = useRoute();

  const { openCompanion, isMJ, currentUserId, loadState, campaignStatus, campaignStatusLabel, changeStatus, prepMode, buildMode } =
    useGameSession();

  const {
    MAP_WIDTH, MAP_HEIGHT, GRID_SIZE, SHOW_GRID, mapUrl, visiblePortals, lightProps, fogConfig, dayNightEnabled, staticLights,
  } = useStageDisplay(() => isMJ.value, () => visionShapes.value);
  // Interface hidden (button of the bar): the map alone.
  const uiHidden = ref(false);
  // Selected token bar: dice turned off for the players, tab the sheet opens on.
  const { canRollDice } = useCampaignPermissions();
  // Sets html.reduce-motion (system or profile setting) for the HUD's CSS, even when the game is opened directly.
  useReducedMotion();
  const sheetStartTab = ref<'sheet' | 'inventory'>('sheet');
  const {
    scale, pan, stageStyle, onWheel, onPointerDown, onPointerMove, onPointerUp, zoomIn, zoomOut, fitView, centerOn, smoothCenterOn,
    mapView, measureMapView, measureMapViewSoon, focusToken, focusPoint, goToPoint, fitToView,
  } = useMapCamera({
    canvasContainerRef,
    tokens: () => tokens.value,
    visibleTokenIds: () => visibleTokenIds.value,
    handleSelect: (id) => handleSelect(id),
    panelOpen: () => !!activePanel.value,
    stageLoading: () => stageLoading.value,
  });
  const { openShortcuts, openCurrentStageConfig, openCampaignSettings } = useGameDialogs(() => isMJ.value);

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

  // Selected token, character sheet dialog, combat turn / target
  const { selectedTokenCharacter, selectedToken, sheetPanelOpen, isSelectedTokenTurn, combatTarget } =
    useSelectedTokenSheet(() => tokens.value);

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

  const mapTools = useMapTools({
    canvasContainerRef, pan, scale, screenToWorld,
    isMJ: () => isMJ.value,
    currentUserId: () => currentUserId.value,
    buildMode: () => buildMode.value,
    campaignStatus: () => campaignStatus.value,
    viewerTokens: () => viewerTokens.value,
    focusPoint,
    measureMapView,
    stopPlacingPin: () => { if (placingPin.value) cancelPlacingPin(); },
  });
  const {
    receivePing, startPingTimer, updatePing, cancelPing, toggleCursors, spawningTemplateId, cancelSpawning, addingPortal,
    wallMode, selectedWallId, wallSnapTarget, cancelWallDrawing, onWallMouseMove, onWallClick, onWallEscape,
    startWallDragSetup, deleteSelectedWall, snapWallPoint, roofMode, selectedRoofId, roofEscape, deleteSelectedRoof,
    giveModeState, cancelGive, rulerMode, rulerColor, setRemoteRuler, startRuler, moveRuler, endRuler, exitTool,
    drawingMode, isDrawing, startDrawing, continueDrawing, finishDrawing, spawnRemoteStroke, placingLight,
    lightEditorOpen, editingLight, pendingLightPos, onToggleLightPlacement, walls, onSelectHand,
  } = mapTools;

  const timeOfDay = useTimeOfDay();

  // Audio: ambience, weather, playlist (watchers + PlaylistPlay/Stop handlers registered here)
  const { onThunder, startStageAudio, resumePlaylist, stopAllAudio } = useGameAudio(() => isMJ.value);

  const {
    visiblePins, placingPin, pinViewerOpen, pinEditorOpen, viewingPin, editingPin,
    pendingPinPos, pinDrag, hoveredPinId, hitTestPin, startPinDrag, checkPinProximity,
    onPinClick, onPinEdit, onPinCreated, onPinUpdated, cancelPlacingPin, findHiddenPins,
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

  useGameSubscriptions(() => isMJ.value);

  // Panel state
  const activePanel = ref<Panel>(null);
  // The side panel slides in / out, the interface is hidden / shown: measure once it is in place.
  watch([activePanel, uiHidden], () => measureMapViewSoon());
  // The chat is one of the sidebar tabs.
  const chatOpen = computed(() => activePanel.value === 'chat');

  // Chat toasts + onMessageCreated handler (registered here, same setup position as before)
  const { chatToasts, dismissChatToast } = useChatToasts(chatOpen);

  function openPanel(p: Exclude<Panel, null>) {
    activePanel.value = activePanel.value === p ? null : p;
  }
  function closePanel() { activePanel.value = null; }

  const tokenMenus = useTokenMenus({ tokens: () => tokens.value, handleSelect, handleDelete, sheetStartTab, sheetPanelOpen });
  const { radialMenu } = tokenMenus;

  // Torch: owner or GM
  const { toggleTorch } = useTokenTorch();
  // Boss bars: only while a boss character's token is in the running combat
  const { bossInCombat } = useBossesInCombat(() => tokens.value, () => isMJ.value);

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

  const { isFullscreen, onFullscreenChange, toggleFullscreen } = useFullscreen();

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
    hitTestPin, startPinDrag, onPinClick, onPinEdit, findHiddenPins,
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

  const { loadError, loadScreen, enterGame, retryLoad } = useGameEntry({ loadState, isMJ: () => isMJ.value, startStageAudio, resumePlaylist });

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

  useHudActions({
    isMJ, currentUserId, selectedToken, rulerMode, drawingMode, prepMode, uiHidden,
    onSelectHand, openPanel, toggleCursors, toggleVoice, toggleTorch, openShortcuts,
  });

  const quick = useQuickActions({ isMJ, combatTarget, subject: useQuickSubject({ isMJ, currentUserId, tokens, selectedToken }) });

  return {
    ...mapTools,
    ...tokenMenus,
    pixiStageRef, canvasContainerRef, openCompanion, isMJ, currentUserId, loadState, prepMode, buildMode,
    uiHidden, sheetStartTab, tokens, timeOfDay, radiusPins, activePanel, openPanel, closePanel, bossInCombat,
    mapStageStyle, pixiGeneration, glContextLost, onGlContextLost, campaignStatus, campaignStatusLabel, changeStatus,
    MAP_WIDTH, MAP_HEIGHT, GRID_SIZE, SHOW_GRID, mapUrl, visiblePortals, lightProps, fogConfig, dayNightEnabled,
    staticLights, canRollDice, scale, pan, onWheel, zoomIn, zoomOut, mapView, focusToken, focusPoint,
    goToPoint, fitToView, openShortcuts, openCurrentStageConfig, openCampaignSettings, snapToGrid, visionShapes,
    visibleLightShapes, visibleTokenIds, viewerTokens, selectedTokenCharacter, selectedToken, sheetPanelOpen,
    isSelectedTokenTurn, combatTarget, onThunder, visiblePins, placingPin, pinViewerOpen, pinEditorOpen, viewingPin,
    editingPin, pendingPinPos, pinDrag, hoveredPinId, onPinCreated, onPinUpdated, handleDelete, onDrop,
    speakingUserIds, speakingTokenIds, chatToasts, dismissChatToast, toggleTorch, isFullscreen, toggleFullscreen,
    stageLoading, onStageReady, onPointerDownWrapped, onPointerMoveWrapped, onPointerUpWrapped, onMapClick,
    onMapDblClick, onMapContextMenu, onGiveClick, loadError, loadScreen, retryLoad, rulesWide, quick,
  };
}

export type GamePageState = ReturnType<typeof useGamePage>;
