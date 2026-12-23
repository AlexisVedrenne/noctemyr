import { computed, reactive, ref } from 'vue';

// zoom=1 in the app = BASE_SCALE in CSS = "comfortable" view of a large map
// zoom=5 ≈ native pixel size (100% of map resolution)
const BASE_SCALE = 0.2;

export function usePanZoom(getMapWidth: () => number, getMapHeight: () => number) {
  const zoom = ref(1);
  const pan = reactive({ x: 0, y: 0 });
  const isPanning = ref(false);
  const last = reactive({ x: 0, y: 0 });

  const scale = computed(() => zoom.value * BASE_SCALE);

  const stageStyle = computed(() => ({
    width: getMapWidth() + 'px',
    height: getMapHeight() + 'px',
    transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${scale.value})`,
    transformOrigin: '0 0',
  }));

  function onWheel(e: WheelEvent) {
    const delta = Math.sign(e.deltaY);
    const factor = delta > 0 ? 0.9 : 1.1;
    const newZoom = Math.max(0.2, Math.min(15, zoom.value * factor));
    const newScale = newZoom * BASE_SCALE;

    // Keep world point under cursor fixed
    const viewport = (e.currentTarget as HTMLElement)?.parentElement;
    const rect = viewport?.getBoundingClientRect();
    if (rect) {
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      pan.x = mx - (mx - pan.x) * (newScale / scale.value);
      pan.y = my - (my - pan.y) * (newScale / scale.value);
    }

    zoom.value = newZoom;
  }
  /** Cursor of the tool in use (inline style), put back after the pan. */
  let cursorBefore = '';
  function onPointerDown(e: MouseEvent) {
    if (!isPanning.value) cursorBefore = (e.currentTarget as HTMLElement).style.cursor;
    isPanning.value = true;
    last.x = e.clientX;
    last.y = e.clientY;
    (e.currentTarget as HTMLElement).style.cursor = 'grabbing';
  }
  function onPointerMove(e: MouseEvent) {
    if (!isPanning.value) return;
    const dx = e.clientX - last.x;
    const dy = e.clientY - last.y;
    pan.x += dx;
    pan.y += dy;
    last.x = e.clientX;
    last.y = e.clientY;
  }
  function onPointerUp(e: MouseEvent) {
    // Also called when the mouse leaves the map without panning: the tool's cursor stays.
    if (!isPanning.value) return;
    isPanning.value = false;
    (e.currentTarget as HTMLElement).style.cursor = cursorBefore;
  }
  function zoomIn() {
    zoom.value = Math.min(15, zoom.value * 1.1);
  }
  function zoomOut() {
    zoom.value = Math.max(0.2, zoom.value * 0.9);
  }
  function resetView() {
    zoom.value = 1;
    pan.x = 0;
    pan.y = 0;
  }

  function fitView(viewportWidth: number, viewportHeight: number) {
    const mapW = getMapWidth();
    const mapH = getMapHeight();
    if (!mapW || !mapH) return;
    const targetCssScale = Math.min(viewportWidth / mapW, viewportHeight / mapH) * 0.95;
    zoom.value = Math.max(0.2, Math.min(15, targetCssScale / BASE_SCALE));
    pan.x = (viewportWidth - mapW * scale.value) / 2;
    pan.y = (viewportHeight - mapH * scale.value) / 2;
  }

  function centerOn(mapX: number, mapY: number, viewportWidth: number, viewportHeight: number) {
    pan.x = viewportWidth / 2 - mapX * scale.value;
    pan.y = viewportHeight / 2 - mapY * scale.value;
  }

  let _panTweenRaf = 0;

  function smoothCenterOn(mapX: number, mapY: number, viewportWidth: number, viewportHeight: number, durationMs = 300) {
    cancelAnimationFrame(_panTweenRaf);
    const startX = pan.x;
    const startY = pan.y;
    const targetX = viewportWidth / 2 - mapX * scale.value;
    const targetY = viewportHeight / 2 - mapY * scale.value;
    const startTime = performance.now();

    function tick(now: number) {
      const t = Math.min((now - startTime) / durationMs, 1);
      const e = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t; // ease-in-out quad
      pan.x = startX + (targetX - startX) * e;
      pan.y = startY + (targetY - startY) * e;
      if (t < 1) _panTweenRaf = requestAnimationFrame(tick);
    }
    _panTweenRaf = requestAnimationFrame(tick);
  }

  return {
    zoom,
    scale,
    pan,
    stageStyle,
    onWheel,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    zoomIn,
    zoomOut,
    resetView,
    fitView,
    centerOn,
    smoothCenterOn,
  };
}
