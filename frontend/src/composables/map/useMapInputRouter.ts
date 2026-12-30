import { nextTick, type ComputedRef, type Ref } from 'vue';
import { MapStore } from 'src/stores/map';
import { WallStore } from 'src/stores/wall';
import { InventoryStore, inventoryKey, inventoryRef } from 'src/stores/inventory';
import notify from 'src/plugin/notify';
import { t } from 'src/plugin/i18n';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import type { PixiStageApi } from 'src/composables/map/useTokenInteraction';
import type { usePanZoom } from 'src/composables/map/usePanZoom';
import type { useRuler } from 'src/composables/map/useRuler';
import type { useWallEditor } from 'src/composables/map/useWallEditor';
import type { usePinInteraction } from 'src/composables/map/usePinInteraction';
import type { useTokenInteraction } from 'src/composables/map/useTokenInteraction';
import type { useStageLifecycle } from 'src/composables/map/useStageLifecycle';
import type { usePingSystem } from 'src/composables/map/usePingSystem';
import type { useLightPlacement } from 'src/composables/map/useLightPlacement';
import type { useGiveMode } from 'src/composables/map/useGiveMode';
import type { useSelectedTokenSheet } from 'src/composables/map/useSelectedTokenSheet';

/**
 * Everything the map input router reads or drives, under the names the page uses.
 * Types come from the composables that own each piece.
 */
export type MapInputContext =
  Pick<ReturnType<typeof usePanZoom>, 'onPointerDown' | 'onPointerMove' | 'onPointerUp'>
  & Pick<ReturnType<typeof useRuler>,
    'rulerMode' | 'rulerColor' | 'startRuler' | 'moveRuler' | 'endRuler'
    | 'drawingMode' | 'isDrawing' | 'startDrawing' | 'continueDrawing' | 'finishDrawing'>
  & Pick<ReturnType<typeof useWallEditor>, 'wallMode' | 'selectedWallId' | 'onWallClick' | 'onWallMouseMove' | 'startWallDragSetup'>
  & { snapWallPoint: ReturnType<typeof useWallEditor>['snapPoint'] }
  & Pick<ReturnType<typeof usePinInteraction>,
    'hitTestPin' | 'startPinDrag' | 'onPinClick' | 'onPinEdit' | 'findHiddenPins'
    | 'placingPin' | 'editingPin' | 'pendingPinPos' | 'pinEditorOpen' | 'hoveredPinId'>
  & Pick<ReturnType<typeof useTokenInteraction>, 'hitTestToken' | 'isOwnerOf' | 'startTokenDrag' | 'handleSelect'>
  & Pick<ReturnType<typeof useStageLifecycle>, 'handleSmartDeselect'>
  & Pick<ReturnType<typeof usePingSystem>, 'startPingTimer' | 'updatePing' | 'cancelPing'>
  & Pick<ReturnType<typeof useLightPlacement>, 'placingLight' | 'editingLight' | 'pendingLightPos' | 'lightEditorOpen'>
  & Pick<ReturnType<typeof useGiveMode>, 'giveModeState' | 'cancelGive'>
  & Pick<ReturnType<typeof useSelectedTokenSheet>, 'sheetPanelOpen'>
  & {
    isMJ: ComputedRef<boolean>;
    currentUserId: ComputedRef<string | null>;
    screenToWorld: (clientX: number, clientY: number) => { x: number; y: number };
    /** Shared with pin / token drags: a drag sets it so the click that follows is ignored. */
    setSuppressNextClick: (v: boolean) => void;
    /** Returns true (and clears the flag) when the current click must be ignored. */
    consumeSuppressedClick: () => boolean;
    radialMenu: Ref<{ token: TokenDto | null; position: { x: number; y: number } }>;
    pixiStageRef: Ref<PixiStageApi | null>;
  };

/**
 * Map input router: decides what a pointer down / move / up, click, double-click or
 * right-click on the map does, in this priority order:
 * right-click (pan) → drawing → ruler → walls (select / Ctrl+draw) → pin (GM) → token → ping + pan.
 */
export function useMapInputRouter(ctx: MapInputContext) {
  const map = MapStore();
  const wallStore = WallStore();
  const inventoryStore = InventoryStore();
  const {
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
    isMJ, currentUserId, screenToWorld, setSuppressNextClick, consumeSuppressedClick,
    radialMenu, pixiStageRef,
  } = ctx;

  function onWallPointerDown(wx: number, wy: number): void {
    const stageId = map.currentStage?.id;
    if (!stageId) return;
    const dragInfo = startWallDragSetup(wx, wy);
    if (!dragInfo) return;

    const { wall } = dragInfo;
    const origX1 = wall.x1, origY1 = wall.y1, origX2 = wall.x2, origY2 = wall.y2;
    const startWx = wx, startWy = wy;
    let didDrag = false;
    let finalX1 = origX1, finalY1 = origY1, finalX2 = origX2, finalY2 = origY2;

    const onMove = (me: MouseEvent) => {
      const wp = screenToWorld(me.clientX, me.clientY);
      didDrag = true;

      if (dragInfo.kind === 'endpoint') {
        const sp = snapWallPoint(wp.x, wp.y);
        if (dragInfo.point === 'start') {
          finalX1 = sp.x; finalY1 = sp.y; finalX2 = origX2; finalY2 = origY2;
        } else {
          finalX1 = origX1; finalY1 = origY1; finalX2 = sp.x; finalY2 = sp.y;
        }
      } else {
        const dx = wp.x - startWx;
        const dy = wp.y - startWy;
        finalX1 = origX1 + dx; finalY1 = origY1 + dy;
        finalX2 = origX2 + dx; finalY2 = origY2 + dy;
      }

      // Direct render bypass — no Vue reactivity, no fog/light recalc during drag
      const tempWalls = wallStore.getByStage(stageId).map((w) =>
        w.id === wall.id ? { ...w, x1: finalX1, y1: finalY1, x2: finalX2, y2: finalY2 } : w,
      );
      pixiStageRef.value?.setWallsDirect(tempWalls, selectedWallId.value);
    };

    const onUp = async () => {
      window.removeEventListener('mousemove', onMove);
      if (!didDrag) return;
      // Sync store once → triggers fog/light recalc one time
      wallStore.updateWallLocal(stageId, wall.id, { x1: finalX1, y1: finalY1, x2: finalX2, y2: finalY2 });
      await wallStore.updateWall(stageId, wall.id, { x1: finalX1, y1: finalY1, x2: finalX2, y2: finalY2 });
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', () => { void onUp(); }, { once: true });
  }

  // Pointer wrappers (orchestrate: ping + pin drag + token drag + pan)
  function onPointerDownWrapped(e: MouseEvent) {
    const { x: wx, y: wy } = screenToWorld(e.clientX, e.clientY);

    // Right-click always pans regardless of active mode
    if (e.button === 2) {
      onPointerDown(e);
      return;
    }

    if (drawingMode.value && e.button === 0) {
      startDrawing(wx, wy);
      return;
    }

    if (rulerMode.value && e.button === 0) {
      startRuler(wx, wy, e.shiftKey);
      return;
    }

    // Select mode: no Ctrl needed — click/drag walls freely
    if (wallMode.value === 'select' && isMJ.value) {
      onWallPointerDown(wx, wy);
      return;
    }

    // Draw modes require Ctrl to place walls. Without Ctrl, normal map interaction.
    if (wallMode.value && isMJ.value && e.ctrlKey) {
      // Always suppress the click event — mousedown owns all wall logic.
      // Without this, the click event re-calls onWallClick after anchor moved to P2,
      // the magnet skips P2's walls (anti-self-snap), and returns raw cursor coords → mini-wall.
      setSuppressNextClick(true);
      void onWallClick(wx, wy); // sets anchor immediately on mousedown

      const startWx = wx, startWy = wy;
      const onDragUp = async (ue: MouseEvent) => {
        const { x, y } = screenToWorld(ue.clientX, ue.clientY);
        if (Math.hypot(x - startWx, y - startWy) >= 10) {
          await onWallClick(x, y); // completes the wall
        }
      };
      window.addEventListener('mouseup', (ue) => { void onDragUp(ue); }, { once: true });
      return;
    }

    if (isMJ.value) {
      const pinHit = pinUnder(wx, wy);
      if (pinHit) { startPinDrag(pinHit, e, wx, wy); return; }
    }

    const hit = hitTestToken(wx, wy);
    if (hit && isOwnerOf(hit)) { startTokenDrag(hit, e, wx, wy); return; }

    if (e.button === 0) startPingTimer(e);
    onPointerDown(e);
  }
  function onPointerMoveWrapped(e: MouseEvent) {
    updatePing(e);
    const { x: wx, y: wy } = screenToWorld(e.clientX, e.clientY);

    if (drawingMode.value && isDrawing.value) {
      continueDrawing(wx, wy);
    }

    moveRuler(wx, wy, e.shiftKey);

    // Always update snap/preview on mouse move — Ctrl is only required for clicking/placing
    onWallMouseMove(wx, wy);
    hoveredPinId.value = pinUnder(wx, wy)?.id ?? null;
    onPointerMove(e);
  }
  function onPointerUpWrapped(e: MouseEvent) {
    cancelPing();

    if (drawingMode.value) {
      finishDrawing(map.currentStage?.id, currentUserId.value ?? '', rulerColor.value);
    }

    endRuler();

    onPointerUp(e);
  }

  /**
   * Give mode: a click on a token gives the item to the inventory that token uses. A click beside any
   * token, or on the token the item comes from, keeps the mode on and says what to do.
   */
  async function onGiveClick(e: MouseEvent) {
    const state = giveModeState.value;
    if (!state) return;
    const { x, y } = screenToWorld(e.clientX, e.clientY);
    const hit = hitTestToken(x, y);
    if (!hit) {
      notify.warningNotify(t('game.giveMode.clickToken'));
      return;
    }
    const target = inventoryRef(hit.character, hit);
    if (inventoryKey(target) === inventoryKey(state.source)) {
      notify.warningNotify(t('game.giveMode.otherToken'));
      return;
    }
    cancelGive();
    await inventoryStore.giveItem(state.source, state.itemId, {
      targetCharacterId: hit.character.id,
      targetTokenId: hit.id,
      quantity: state.quantity,
    }, target);
  }

  // Map click handlers
  /** Token under the pointer that this user may select. */
  function ownTokenUnder(x: number, y: number) {
    const hit = hitTestToken(x, y);
    return hit && isOwnerOf(hit) ? hit : null;
  }
  /** Pin under the pointer. Its zone may be wide: a token to select or move in it comes first. */
  function pinUnder(x: number, y: number) {
    return ownTokenUnder(x, y) ? null : hitTestPin(x, y);
  }
  async function onMapClick(e: MouseEvent) {
    if (consumeSuppressedClick()) return;
    const { x, y } = screenToWorld(e.clientX, e.clientY);

    // Select mode: click without Ctrl to select/deselect walls
    if (wallMode.value === 'select' && isMJ.value) {
      await onWallClick(x, y);
      return;
    }
    // Draw modes: handled via suppressNextClick in onPointerDownWrapped (Ctrl+click)

    if (placingLight.value && isMJ.value) {
      editingLight.value = null;
      pendingLightPos.value = { x, y };
      lightEditorOpen.value = true;
      return;
    }

    if (placingPin.value && isMJ.value) {
      const pinHit = pinUnder(x, y);
      if (!pinHit) {
        placingPin.value = false;
        editingPin.value = null;
        pendingPinPos.value = { x, y };
        pinEditorOpen.value = true;
        return;
      }
    }

    const own = ownTokenUnder(x, y);
    if (own) { handleSelect(own.id); return; }
    const pinHit = hitTestPin(x, y);
    if (pinHit) { onPinClick(pinHit); return; }
    void findHiddenPins({ x, y });
    if (!hitTestToken(x, y)) handleSmartDeselect();
  }
  function onMapDblClick(e: MouseEvent) {
    const { x, y } = screenToWorld(e.clientX, e.clientY);
    const hit = hitTestToken(x, y);
    if (hit && isOwnerOf(hit)) {
      handleSelect(hit.id);
      void nextTick(() => { sheetPanelOpen.value = true; });
    }
  }
  function onMapContextMenu(e: MouseEvent) {
    const { x, y } = screenToWorld(e.clientX, e.clientY);

    if (wallMode.value && isMJ.value) return; // right-click is pan in all wall modes

    const pinHit = pinUnder(x, y);
    if (pinHit && isMJ.value) { onPinEdit(pinHit); return; }
    const hit = hitTestToken(x, y);
    if (hit && isOwnerOf(hit)) {
      radialMenu.value = { token: hit, position: { x: e.clientX, y: e.clientY } };
    }
  }

  return {
    onPointerDownWrapped, onPointerMoveWrapped, onPointerUpWrapped,
    onMapClick, onMapDblClick, onMapContextMenu, onGiveClick,
  };
}
