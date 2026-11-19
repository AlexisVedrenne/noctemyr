import { ref, computed, onUnmounted } from 'vue';

/**
 * Card dragged by its header (call `startDrag` on mousedown), offset saved in localStorage
 * under `storageKey`. Mousedown on a button / link does not start a drag.
 */
export function useDraggableCard(storageKey: string) {
  function load(): { x: number; y: number } {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) return JSON.parse(raw) as { x: number; y: number };
    } catch { /* storage unavailable or corrupt: start centered */ }
    return { x: 0, y: 0 };
  }

  const pos = ref(load());
  let startX = 0, startY = 0, startPx = 0, startPy = 0;

  const style = computed(() => ({ transform: `translate(${pos.value.x}px, ${pos.value.y}px)` }));

  function onMove(e: MouseEvent) {
    pos.value = { x: startPx + e.clientX - startX, y: startPy + e.clientY - startY };
  }

  function stopDrag() {
    try { localStorage.setItem(storageKey, JSON.stringify(pos.value)); } catch { /* not saved */ }
    document.removeEventListener('mousemove', onMove);
    document.removeEventListener('mouseup', stopDrag);
  }

  function startDrag(e: MouseEvent) {
    if ((e.target as Element).closest('button, [role="button"], a')) return;
    startX = e.clientX; startY = e.clientY;
    startPx = pos.value.x; startPy = pos.value.y;
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', stopDrag);
  }

  onUnmounted(() => {
    document.removeEventListener('mousemove', onMove);
    document.removeEventListener('mouseup', stopDrag);
  });

  return { style, startDrag };
}
