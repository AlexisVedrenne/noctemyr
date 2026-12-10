import { onBeforeUnmount, onMounted, type Ref } from 'vue';
import { useReducedMotion } from './useReducedMotion';

/**
 * 3D tilt + glare under the pointer for the `.tilt` elements inside `root`
 * (one delegated listener). The glare reads `--gx` / `--gy`. An element with
 * `data-lift` keeps its raised position (the active table of the reel).
 * Only `transform` and custom properties change: no layout, no filter.
 */
export function useTilt(root: Ref<HTMLElement | null>) {
  const { reduced } = useReducedMotion();

  function move(e: PointerEvent) {
    if (reduced.value || e.pointerType === 'touch') return;
    const el = (e.target as Element | null)?.closest?.<HTMLElement>('.tilt');
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
    const lift = el.dataset.lift === 'true' ? ' translateY(-10px)' : '';
    el.style.transform = `perspective(700px) rotateX(${(0.5 - py) * 10}deg) rotateY(${(px - 0.5) * 12}deg)${lift}`;
    el.style.setProperty('--gx', `${px * 100}%`);
    el.style.setProperty('--gy', `${py * 100}%`);
  }

  function out(e: PointerEvent) {
    const el = (e.target as Element | null)?.closest?.<HTMLElement>('.tilt');
    if (el && !el.contains(e.relatedTarget as Node | null)) el.style.transform = '';
  }

  onMounted(() => {
    root.value?.addEventListener('pointermove', move, { passive: true });
    root.value?.addEventListener('pointerout', out, { passive: true });
  });
  onBeforeUnmount(() => {
    root.value?.removeEventListener('pointermove', move);
    root.value?.removeEventListener('pointerout', out);
  });
}
