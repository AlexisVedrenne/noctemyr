import { ref, computed, onUnmounted } from 'vue';

/** A side or a corner of the card: letters among n, s, e, w ('se' = bottom right corner). */
export type ResizeEdge = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

interface CardState { x: number; y: number; w?: number | undefined; h?: number | undefined }

export interface ResizeLimits { minW: number; minH: number }

/**
 * Card dragged by its header (call `startDrag` on mousedown) and resized by its sides and corners
 * (`startResize(edge, e)` on pointerdown), offset and size saved in localStorage under `storageKey`.
 * Mousedown on a button / link does not start a drag.
 *
 * The card is centred by its container (a Quasar dialog): when one side grows by d, the card is
 * moved by d / 2 towards it, so the opposite side stays where it was and the side follows the pointer.
 * No size saved = the card keeps its CSS size.
 */
export function useDraggableCard(storageKey: string, limits: ResizeLimits = { minW: 340, minH: 320 }) {
  function load(): CardState {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const v = JSON.parse(raw) as CardState;
        return { x: Number(v.x) || 0, y: Number(v.y) || 0, w: v.w ? Number(v.w) : undefined, h: v.h ? Number(v.h) : undefined };
      }
    } catch { /* storage unavailable or corrupt: start centered */ }
    return { x: 0, y: 0 };
  }

  const state = ref<CardState>(load());
  const save = () => {
    try { localStorage.setItem(storageKey, JSON.stringify(state.value)); } catch { /* not saved */ }
  };

  const style = computed(() => ({
    transform: `translate(${state.value.x}px, ${state.value.y}px)`,
    ...(state.value.w ? { width: `${state.value.w}px` } : {}),
    ...(state.value.h ? { height: `${state.value.h}px` } : {}),
  }));
  /** The user gave the card a height: its body fills it (else the CSS height applies). */
  const sized = computed(() => !!state.value.h);

  // ── Move ──
  let startX = 0, startY = 0, startPx = 0, startPy = 0;
  function onMove(e: MouseEvent) {
    state.value = { ...state.value, x: startPx + e.clientX - startX, y: startPy + e.clientY - startY };
  }
  function stopDrag() {
    save();
    document.removeEventListener('mousemove', onMove);
    document.removeEventListener('mouseup', stopDrag);
  }
  function startDrag(e: MouseEvent) {
    if ((e.target as Element).closest('button, [role="button"], a')) return;
    startX = e.clientX; startY = e.clientY;
    startPx = state.value.x; startPy = state.value.y;
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', stopDrag);
  }

  // ── Resize ──
  let edge: ResizeEdge = 'se';
  let from = { px: 0, py: 0, x: 0, y: 0, w: 0, h: 0 };
  function onResize(e: PointerEvent) {
    const maxW = window.innerWidth * 0.96;
    const maxH = window.innerHeight * 0.9;
    const dx = e.clientX - from.px;
    const dy = e.clientY - from.py;
    let { x, y, w, h } = from;
    if (edge.includes('e')) { const nw = clamp(from.w + dx, limits.minW, maxW); x = from.x + (nw - from.w) / 2; w = nw; }
    if (edge.includes('w')) { const nw = clamp(from.w - dx, limits.minW, maxW); x = from.x - (nw - from.w) / 2; w = nw; }
    if (edge.includes('s')) { const nh = clamp(from.h + dy, limits.minH, maxH); y = from.y + (nh - from.h) / 2; h = nh; }
    if (edge.includes('n')) { const nh = clamp(from.h - dy, limits.minH, maxH); y = from.y - (nh - from.h) / 2; h = nh; }
    state.value = { x, y, w: Math.round(w), h: Math.round(h) };
  }
  function stopResize() {
    save();
    document.removeEventListener('pointermove', onResize);
    document.removeEventListener('pointerup', stopResize);
    document.removeEventListener('pointercancel', stopResize);
    document.body.style.removeProperty('user-select');
  }
  /** Starts resizing from a side or a corner; the card element gives the size to start from. */
  function startResize(which: ResizeEdge, e: PointerEvent) {
    const card = (e.currentTarget as HTMLElement).closest<HTMLElement>('[data-resizable-card]');
    if (!card || e.button !== 0) return;
    e.preventDefault();
    edge = which;
    from = { px: e.clientX, py: e.clientY, x: state.value.x, y: state.value.y, w: card.offsetWidth, h: card.offsetHeight };
    document.body.style.userSelect = 'none';
    document.addEventListener('pointermove', onResize);
    document.addEventListener('pointerup', stopResize);
    document.addEventListener('pointercancel', stopResize);
  }
  /** Back to the size of the CSS (double click on a handle); the position is kept. */
  function resetSize() {
    state.value = { x: state.value.x, y: state.value.y };
    save();
  }

  onUnmounted(() => {
    document.removeEventListener('mousemove', onMove);
    document.removeEventListener('mouseup', stopDrag);
    stopResize();
  });

  return { style, sized, startDrag, startResize, resetSize };
}

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), Math.max(min, max));
