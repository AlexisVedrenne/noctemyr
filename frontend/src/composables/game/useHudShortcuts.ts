import { onBeforeUnmount, onMounted } from 'vue';

/** Single-key shortcuts of the game HUD (listed in the "?" window). */
export const HUD_SHORTCUTS = [
  { key: 'v', action: 'hand', label: 'game.shortcuts.hand', gmOnly: false },
  { key: 'r', action: 'ruler', label: 'game.shortcuts.ruler', gmOnly: false },
  { key: 'd', action: 'draw', label: 'game.shortcuts.draw', gmOnly: false },
  { key: 'c', action: 'chat', label: 'game.shortcuts.chat', gmOnly: false },
  { key: 'a', action: 'actors', label: 'game.shortcuts.actors', gmOnly: true },
  { key: 'k', action: 'combat', label: 'game.shortcuts.combat', gmOnly: false },
  { key: 'j', action: 'journal', label: 'game.shortcuts.journal', gmOnly: false },
  { key: 'g', action: 'rules', label: 'game.shortcuts.rules', gmOnly: false },
  { key: 'm', action: 'maps', label: 'game.shortcuts.maps', gmOnly: true },
  { key: 'e', action: 'encounters', label: 'game.shortcuts.encounters', gmOnly: true },
  { key: '1', action: 'play', label: 'game.shortcuts.play', gmOnly: true },
  { key: '2', action: 'prep', label: 'game.shortcuts.prep', gmOnly: true },
  { key: 'l', action: 'torch', label: 'game.shortcuts.torch', gmOnly: false },
  { key: 'p', action: 'cursors', label: 'game.shortcuts.cursors', gmOnly: false },
  { key: 'u', action: 'voice', label: 'game.shortcuts.voice', gmOnly: false },
  { key: 'h', action: 'hideUi', label: 'game.shortcuts.hideUi', gmOnly: false },
  { key: '?', action: 'help', label: 'game.shortcuts.help', gmOnly: false },
] as const;

export type HudAction = (typeof HUD_SHORTCUTS)[number]['action'];

/** Typing in a field, or a modal window open: the keys are not for the game. */
export function isShortcutBlocked(e: KeyboardEvent): boolean {
  const el = e.target as HTMLElement | null;
  if (el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))) return true;
  return !!document.querySelector('.q-dialog--modal');
}

/**
 * Listens to the HUD shortcuts on the window. Ignored while typing (fields,
 * rich text), with a modifier key, or when a modal window has the focus.
 */
export function useHudShortcuts(isMJ: () => boolean, run: (action: HudAction) => void) {
  function onKey(e: KeyboardEvent) {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    if (isShortcutBlocked(e)) return;
    const key = e.key.length === 1 ? e.key.toLowerCase() : '';
    const hit = HUD_SHORTCUTS.find((k) => k.key === key);
    if (!hit || (hit.gmOnly && !isMJ())) return;
    e.preventDefault();
    run(hit.action);
  }
  onMounted(() => window.addEventListener('keydown', onKey));
  onBeforeUnmount(() => window.removeEventListener('keydown', onKey));
}
