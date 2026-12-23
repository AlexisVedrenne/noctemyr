import type { Ref } from 'vue';
import { useHudShortcuts } from 'src/composables/game/useHudShortcuts';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import type { Panel } from './types';

interface HudActions {
  isMJ: Readonly<Ref<boolean>>;
  currentUserId: Readonly<Ref<string | null>>;
  selectedToken: Readonly<Ref<TokenDto | null>>;
  rulerMode: Ref<boolean>;
  drawingMode: Ref<boolean>;
  prepMode: Ref<boolean>;
  uiHidden: Ref<boolean>;
  onSelectHand: () => void;
  openPanel: (panel: Exclude<Panel, null>) => void;
  toggleCursors: () => void;
  toggleVoice: () => void;
  toggleTorch: (token: TokenDto) => Promise<void>;
  openShortcuts: () => void;
}

/** HUD shortcuts (single keys, ignored while typing): see the "?" window. */
export function useHudActions({
  isMJ, currentUserId, selectedToken, rulerMode, drawingMode, prepMode, uiHidden,
  onSelectHand, openPanel, toggleCursors, toggleVoice, toggleTorch, openShortcuts,
}: HudActions): void {
  useHudShortcuts(() => isMJ.value, (action) => {
    switch (action) {
      case 'hand': onSelectHand(); break;
      case 'ruler': rulerMode.value = !rulerMode.value; break;
      case 'draw': drawingMode.value = !drawingMode.value; break;
      case 'chat': openPanel('chat'); break;
      case 'actors': openPanel('actors'); break;
      case 'combat': openPanel('combat'); break;
      case 'journal': openPanel('journal'); break;
      case 'rules': openPanel('rules'); break;
      case 'maps': openPanel('scenes'); break;
      case 'encounters': openPanel('encounter'); break;
      case 'play': prepMode.value = false; break;
      case 'prep': prepMode.value = true; break;
      case 'hideUi': uiHidden.value = !uiHidden.value; break;
      case 'cursors': toggleCursors(); break;
      case 'voice': toggleVoice(); break;
      case 'torch': if (selectedToken.value && (isMJ.value || selectedToken.value.character?.owner?.id === currentUserId.value)) void toggleTorch(selectedToken.value); break;
      case 'help': openShortcuts(); break;
    }
  });
}
