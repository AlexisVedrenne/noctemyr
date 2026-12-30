import { ref, computed, watch, type Ref } from 'vue';
import { MapStore } from 'src/stores/map';
import { usePingSystem } from 'src/composables/map/usePingSystem';
import { useLiveCursors } from 'src/composables/map/useLiveCursors';
import { useSpawnSystem } from 'src/composables/map/useSpawnSystem';
import { usePortalManagement } from 'src/composables/map/usePortalManagement';
import { useWallEditor } from 'src/composables/map/useWallEditor';
import { useRoofEditor } from 'src/composables/map/useRoofEditor';
import { useRoofs } from 'src/composables/map/useRoofs';
import { useGiveMode } from 'src/composables/map/useGiveMode';
import { useRealtimeWalls } from 'src/composables/realtime/useRealtimeWalls';
import { WallStore } from 'src/stores/wall';
import { useLightPlacement } from 'src/composables/map/useLightPlacement';
import { useRuler } from 'src/composables/map/useRuler';
import { useDoorSound } from 'src/composables/audio/useDoorSound';
import { isPointSeenBy } from 'src/pixi/visionRaycasting';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import type { WallDto } from 'src/interfaces/api/map/wallDto';
import type { usePanZoom } from 'src/composables/map/usePanZoom';

interface ToolDeps {
  canvasContainerRef: Ref<HTMLElement | null>;
  pan: ReturnType<typeof usePanZoom>['pan'];
  scale: Ref<number>;
  screenToWorld: (clientX: number, clientY: number) => { x: number; y: number };
  isMJ: () => boolean;
  currentUserId: () => string | null;
  buildMode: () => boolean;
  campaignStatus: () => string;
  viewerTokens: () => TokenDto[];
  focusPoint: (x: number, y: number) => void;
  measureMapView: () => void;
  stopPlacingPin: () => void;
}

/** Tools of the map: pings, cursors, encounters, portals, walls, roofs, giving, ruler, drawing, lights. */
export function useMapTools(deps: ToolDeps) {
  const map = MapStore();
  const wallStore = WallStore();
  const { canvasContainerRef, pan, scale, screenToWorld } = deps;

  // Pings (hold the button: gauge, then the ping in the sender's colour; Alt = alert, Shift (GM) = look here)
  const { activePings, charge: pingCharge, receivePing, startPingTimer, updatePing, cancelPing } = usePingSystem({
    getStageId: () => map.currentStage?.id,
    getContainer: () => canvasContainerRef.value,
    screenToWorld,
    isMJ: () => deps.isMJ(),
    onFocus: (x, y) => deps.focusPoint(x, y),
  });
  // The rail appears once the game is loaded: measure the visible part again for each new ping.
  watch(() => activePings.value.length, (n, prev) => { if (n > prev) deps.measureMapView(); });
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
    () => deps.isMJ(),
    // Building: a click on a portal edits it, it does not cross it.
    () => (deps.buildMode() ? 'Preparation' : deps.campaignStatus()),
    () => canvasContainerRef.value,
  );

  const {
    wallMode, drawingAnchor, previewPos: wallPreviewPos,
    selectedWallId, wallSnapEnabled, snapTargetPos: wallSnapTarget,
    setWallMode, cancelDrawing: cancelWallDrawing, onWallMouseMove, onWallClick, onWallEscape,
    startWallDragSetup, deleteSelectedWall, toggleWallSnap, snapPoint: snapWallPoint,
  } = useWallEditor(() => map.currentStage?.id, () => map.gridSize);

  const { playDoorSound } = useDoorSound();

  // Someone else opened / closed a door: the GM always hears it, a player only when the door is
  // within the vision of their tokens (like the door buttons they can see).
  useRealtimeWalls(() => map.currentStage?.id ?? null, {
    onDoorToggled: (wall, isOpening) => {
      const heard = deps.isMJ()
        || isPointSeenBy((wall.x1 + wall.x2) / 2, (wall.y1 + wall.y2) / 2, deps.viewerTokens(), walls.value, map.gridSize);
      if (heard) playDoorSound(wall.soundPreset, isOpening);
    },
  });

  const walls = computed(() => wallStore.getByStage(map.currentStage?.id ?? ''));

  // Roofs: loaded for everyone (the weather does not fall under them), drawn by the GM ("prepare").
  useRoofs(() => map.currentStage?.id ?? null);
  const {
    active: roofMode, draft: roofDraft, hover: roofHover, rect: roofRect, selectedId: selectedRoofId,
    dragPoints: roofDragPoints, openEnds: roofOpenEnds, roofs: stageRoofs, escape: roofEscape, deleteSelected: deleteSelectedRoof,
  } = useRoofEditor({
    container: () => canvasContainerRef.value,
    screenToWorld,
    getStageId: () => map.currentStage?.id ?? null,
    gridSize: () => map.gridSize,
    scale: () => scale.value,
    walls: () => walls.value,
  });
  /** One tool at a time: the Roof tool stops the others, and they stop it. */
  function toggleRoofTool() {
    const on = !roofMode.value;
    onSelectHand();
    addingPortal.value = false;
    deps.stopPlacingPin();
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
  } = useRuler(() => pan, () => scale.value, () => map.gridSize, () => deps.currentUserId());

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

  return {
    activePings, pingCharge, receivePing, startPingTimer, updatePing, cancelPing, liveCursors, showCursors,
    toggleCursors, spawningTemplateId, spawningTemplateName, spawningTokenCount, cancelSpawning, draggingSpawn,
    tempSpawnX, tempSpawnY, onStartSpawning, onSpawnClick, onSpawnPointerDown, addingPortal, portalDialog,
    editingPortal, draggingPortalId, draggingPortalPos, portalForm, portalTargetOptions, portalReturnOptions,
    portalIconOptions, onPortalPlacementClick, onConfirmCreatePortal, onDeletePortal, onPortalPointerDown,
    onPortalClick, onEditPortal, wallMode, drawingAnchor, wallPreviewPos, selectedWallId, wallSnapEnabled,
    wallSnapTarget, setWallMode, cancelWallDrawing, onWallMouseMove, onWallClick, onWallEscape, startWallDragSetup,
    deleteSelectedWall, toggleWallSnap, snapWallPoint, roofMode, roofDraft, roofHover, roofRect, selectedRoofId,
    roofDragPoints, roofOpenEnds, stageRoofs, roofEscape, deleteSelectedRoof, giveModeState, cancelGive, rulerMode, rulerColor,
    rulerSvgData, remoteRulerSvgData, setRemoteRuler, startRuler, moveRuler, endRuler, exitTool, drawingMode,
    isDrawing, startDrawing, continueDrawing, finishDrawing, spawnRemoteStroke, strokesSvgData, currentStrokeSvgPoints,
    placingLight, showLightIcons, lightEditorOpen, editingLight, pendingLightPos, onToggleLightPlacement,
    onLightMarkerDblClick, walls, selectedWall, giveItemName, wallSoundDialogOpen, wallSoundDialogWall, lightBatchOpen,
    toggleRoofTool, onSelectHand, onWallDblClick,
  };
}
