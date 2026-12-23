import { useKeyRepeat } from 'src/composables/map/useKeyRepeat';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';

function isTypingTarget(el: EventTarget | null): boolean {
  const node = el as HTMLElement | null;
  if (!node) return false;
  const tag = node.tagName?.toLowerCase() ?? '';
  if (['input', 'textarea', 'select'].includes(tag)) return true;
  return node.isContentEditable;
}

export function useGameKeyboard(
  moveSelectedTokenBy: (dx: number, dy: number) => void,
  handleDelete: (id: string) => Promise<void>,
  flushKeyboardMove: () => void,
  getSelectedTokenId: () => string | null | undefined,
  getTokens: () => TokenDto[],
  isOwnerOf: (t: TokenDto) => boolean,
  onEscape: () => void,
  onDeletePressed?: () => boolean,
  // false = token moves/deletes refused (player while the campaign is not Active; the server refuses too).
  canActOnMap: () => boolean = () => true,
) {
  const keyRepeat = useKeyRepeat();

  function onKeyDown(e: KeyboardEvent) {
    if (isTypingTarget(e.target)) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    if (e.key === 'Escape') {
      onEscape();
      return;
    }

    if (e.key === 'Delete') {
      if (onDeletePressed?.()) { e.preventDefault(); return; }
      if (!canActOnMap()) return;
      const id = getSelectedTokenId();
      if (!id) return;
      const t = getTokens().find((tk) => tk.id === id);
      if (t && !isOwnerOf(t)) return;
      e.preventDefault();
      keyRepeat.clear();
      void handleDelete(id);
      return;
    }

    const dirs: Record<string, [number, number]> = {
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
    };
    const dir = dirs[e.key];
    if (!dir || !canActOnMap()) return;
    e.preventDefault();
    // Skip native browser key-repeat events: let the internal interval handle pacing at
    // a constant rate (150 ms), instead of the variable OS key-repeat rate.
    if (e.repeat) return;
    keyRepeat.trigger(() => moveSelectedTokenBy(dir[0], dir[1]));
  }

  function onKeyUp() {
    keyRepeat.clear();
    flushKeyboardMove();
  }

  return { onKeyDown, onKeyUp, keyRepeat };
}
