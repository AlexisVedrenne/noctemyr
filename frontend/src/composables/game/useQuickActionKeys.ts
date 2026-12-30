import { onBeforeUnmount, onMounted } from 'vue';
import { isShortcutBlocked } from './useHudShortcuts';

/**
 * Keys 1 to 9 of the shortcut bar. By place on the keyboard (on a French one the digits need Shift).
 * The GM has 1 and 2 for Play / Prepare: their bar takes Alt + the digit.
 */
export function useQuickActionKeys(isMJ: () => boolean, run: (index: number, e: KeyboardEvent) => void) {
  function onKey(e: KeyboardEvent) {
    const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1];
    if (!digit || e.repeat || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey !== isMJ()) return;
    if (isShortcutBlocked(e)) return;
    e.preventDefault();
    run(Number(digit) - 1, e);
  }
  onMounted(() => window.addEventListener('keydown', onKey));
  onBeforeUnmount(() => window.removeEventListener('keydown', onKey));
}
