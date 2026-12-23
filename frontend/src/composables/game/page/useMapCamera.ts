import { ref, onMounted, onBeforeUnmount, type Ref } from 'vue';
import { MapStore } from 'src/stores/map';
import { usePanZoom } from 'src/composables/map/usePanZoom';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';

interface CameraDeps {
  canvasContainerRef: Ref<HTMLElement | null>;
  tokens: () => TokenDto[];
  visibleTokenIds: () => Set<string>;
  handleSelect: (tokenId: string) => void;
  panelOpen: () => boolean;
  stageLoading: () => boolean;
}

/** View of the map: pan, zoom, centring on a token or a point, part left visible by the side panel. */
export function useMapCamera(deps: CameraDeps) {
  const map = MapStore();
  const { canvasContainerRef } = deps;

  // Turn order: a portrait selects its token and brings it to the centre.
  function focusToken(tokenId: string) {
    const tok = deps.tokens().find((x) => x.id === tokenId);
    // A token this user does not see stays hidden (no selection, no camera move).
    if (!tok || !deps.visibleTokenIds().has(tokenId)) return;
    deps.handleSelect(tokenId);
    const g = map.gridSize;
    const w = (tok.character?.tokenWidthCells ?? 1) * g;
    const h = (tok.character?.tokenHeightCells ?? 1) * g;
    focusPoint(tok.positionX + w / 2, tok.positionY + h / 2);
  }
  /** Width of the map left visible by an open side panel, in pixels. */
  function visibleMapWidth(): number {
    const el = canvasContainerRef.value;
    let width = el?.clientWidth ?? window.innerWidth;
    const side = deps.panelOpen() ? document.querySelector('.sg-sidebar') : null;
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
      while ((deps.stageLoading() || map.currentStage?.id !== stageId) && Date.now() - started < 8000) {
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
  // Pan & zoom
  const { scale, pan, stageStyle, onWheel, onPointerDown, onPointerMove, onPointerUp, zoomIn, zoomOut, fitView, centerOn, smoothCenterOn } =
    usePanZoom(() => map.mapWidth, () => map.mapHeight);

  // "Fit" button of the map view: the whole level in the canvas.
  function fitToView() {
    const el = canvasContainerRef.value;
    if (el) fitView(el.clientWidth, el.clientHeight);
  }
  /** The side panel slides in / out: measure once it is in place. */
  function measureMapViewSoon() {
    if (mapViewTimer) clearTimeout(mapViewTimer);
    mapViewTimer = setTimeout(measureMapView, 320);
  }

  return {
    scale, pan, stageStyle, onWheel, onPointerDown, onPointerMove, onPointerUp, zoomIn, zoomOut, fitView, centerOn, smoothCenterOn,
    mapView, measureMapView, measureMapViewSoon, focusToken, focusPoint, goToPoint, fitToView,
  };
}
