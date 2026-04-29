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
    zoom.value = Math.max(0.2, Math.min(15, zoom.value * factor));
  }
  function onPointerDown(e: MouseEvent) {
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
    isPanning.value = false;
    (e.currentTarget as HTMLElement).style.cursor = 'grab';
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
  };
}
