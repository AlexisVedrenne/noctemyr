import { computed, reactive, ref } from 'vue';

export function usePanZoom(getMapWidth: () => number, getMapHeight: () => number) {
  const zoom = ref(1);
  const pan = reactive({ x: 0, y: 0 });
  const isPanning = ref(false);
  const last = reactive({ x: 0, y: 0 });

  const stageStyle = computed(() => ({
    width: getMapWidth() + 'px',
    height: getMapHeight() + 'px',
    transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom.value})`,
    transformOrigin: '0 0',
  }));

  function onWheel(e: WheelEvent) {
    const delta = Math.sign(e.deltaY);
    const factor = delta > 0 ? 0.9 : 1.1;
    zoom.value = Math.max(0.2, Math.min(3, zoom.value * factor));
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
    zoom.value = Math.min(3, zoom.value * 1.1);
  }
  function zoomOut() {
    zoom.value = Math.max(0.3, zoom.value * 0.9);
  }
  function resetView() {
    zoom.value = 1;
    pan.x = 0;
    pan.y = 0;
  }

  return {
    zoom,
    pan,
    stageStyle,
    onWheel,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    zoomIn,
    zoomOut,
    resetView,
  };
}
