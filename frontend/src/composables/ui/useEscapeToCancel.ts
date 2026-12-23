import { onMounted, onBeforeUnmount } from 'vue';

/**
 * Escape key for a `persistent` editor dialog: Quasar swallows it (it only shakes the dialog),
 * so the key is caught on the window while the editor is mounted and handed to `onEscape`
 * (which typically asks before discarding). `isBlocked` lets a confirmation that is open
 * keep the key for itself.
 */
export function useEscapeToCancel(onEscape: () => void, isBlocked: () => boolean = () => false) {
  function onKeydown(e: KeyboardEvent) {
    if (e.key !== 'Escape' || isBlocked()) return;
    e.preventDefault();
    e.stopPropagation();
    onEscape();
  }
  onMounted(() => window.addEventListener('keydown', onKeydown, true));
  onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown, true));
}
