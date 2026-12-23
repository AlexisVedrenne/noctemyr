import { ref, type Ref } from 'vue';
import { MapStore } from 'src/stores/map';
import { TokenStore } from 'src/stores/token';
import { CharacterStore } from 'src/stores/character';
import { useQuasar } from 'quasar';
import CharacterConfigDialog from 'src/components/form/character/CharacterConfigDialog.vue';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';

interface MenuDeps {
  tokens: () => TokenDto[];
  handleSelect: (tokenId: string) => void;
  handleDelete: (tokenId: string) => Promise<void>;
  sheetStartTab: Ref<'sheet' | 'inventory'>;
  sheetPanelOpen: Ref<boolean>;
}

/** Radial menu and wardrobe of a token. */
export function useTokenMenus(deps: MenuDeps) {
  const $q = useQuasar();
  const map = MapStore();
  const tokenStore = TokenStore();
  const characterStore = CharacterStore();

  // conditionsOnly: the token bar's "States" opens the list alone, without the ring of actions.
  const radialMenu = ref<{ token: TokenDto | null; position: { x: number; y: number }; conditionsOnly?: boolean }>({
    token: null,
    position: { x: 0, y: 0 },
  });
  async function onAddCondition(tokenId: string, defId: string) {
    const stageId = map.currentStage?.id;
    if (!stageId) return;
    await tokenStore.addConditionToToken(stageId, tokenId, defId);
    const updated = tokenStore.tokensByStage[stageId]?.find((t) => t.id === tokenId);
    if (updated) radialMenu.value.token = updated;
  }
  async function onRemoveCondition(tokenId: string, conditionId: string) {
    const stageId = map.currentStage?.id;
    if (!stageId) return;
    await tokenStore.removeConditionFromToken(stageId, tokenId, conditionId);
    const updated = tokenStore.tokensByStage[stageId]?.find((t) => t.id === tokenId);
    if (updated) radialMenu.value.token = updated;
  }
  // Radial menu: delete (with confirmation, GM) and open the token's sheet.
  async function onRadialDeleteToken(tokenId: string) {
    radialMenu.value.token = null;
    await deps.handleDelete(tokenId);
  }
  function onRadialOpenSheet(tokenId: string, tab: 'sheet' | 'inventory' = 'sheet') {
    radialMenu.value.token = null;
    deps.handleSelect(tokenId);
    deps.sheetStartTab.value = tab;
    deps.sheetPanelOpen.value = true;
  }
  /** GM: the settings of the token's character (radial menu, token bar). */
  function onConfigureToken(tokenId: string) {
    const token = deps.tokens().find((x) => x.id === tokenId);
    const id = token?.character?.id;
    const character = id ? characterStore.getCharacters.find((c) => c.id === id) : null;
    if (character) $q.dialog({ component: CharacterConfigDialog, componentProps: { character } });
  }

  // Wardrobe
  const wardrobeState = ref<{ token: TokenDto | null; position: { x: number; y: number } }>({
    token: null,
    position: { x: 0, y: 0 },
  });
  function onOpenWardrobe(tokenId: string, position: { x: number; y: number }) {
    const stageId = map.currentStage?.id;
    if (!stageId) return;
    const token = tokenStore.tokensByStage[stageId]?.find((t) => t.id === tokenId) ?? null;
    wardrobeState.value = { token, position: { x: position.x + 64, y: position.y - 80 } };
  }
  function onWardrobeSkinSet() {
    wardrobeState.value.token = null;
  }

  return {
    radialMenu, onAddCondition, onRemoveCondition, onRadialDeleteToken, onRadialOpenSheet, onConfigureToken,
    wardrobeState, onOpenWardrobe, onWardrobeSkinSet,
  };
}
