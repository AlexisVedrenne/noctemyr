import { api } from 'src/boot/axios';
import { CharacterStore } from 'src/stores/character';
import { TokenStore } from 'src/stores/token';
import { campaignParams } from 'src/utils/campaignContext';
import { apiErrorMessage } from 'src/plugin/apiError';
import notify from 'src/plugin/notify';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';

/** A light is set up on this token's character (the torch button only shows then). */
export function hasTorch(token: TokenDto | null | undefined): boolean {
  return (token?.character?.lightRangeMeters ?? 0) > 0;
}

/**
 * Torch switch: turns the light of a token's character on or off. Shown at once,
 * put back as the server has it when the request fails.
 */
export function useTokenTorch() {
  const characterStore = CharacterStore();
  const tokenStore = TokenStore();

  function apply(characterId: string, lightEnabled: boolean) {
    const list = characterStore.currentCharacters || [];
    const idx = list.findIndex((c) => c.id === characterId);
    if (idx >= 0) {
      const next = list.slice();
      next[idx] = { ...list[idx]!, lightEnabled };
      characterStore.currentCharacters = next;
    }
    for (const sid of Object.keys(tokenStore.tokensByStage || {})) {
      for (const t of tokenStore.tokensByStage[sid] || []) {
        if (t.character?.id === characterId) t.character = { ...t.character, lightEnabled };
      }
    }
  }

  async function toggleTorch(token: TokenDto | null | undefined) {
    const character = token?.character;
    if (!character || !hasTorch(token)) return;
    const before = !!character.lightEnabled;
    apply(character.id, !before);
    try {
      await api.put(`character/${character.id}/light`, { enabled: !before }, { params: campaignParams(character.id) });
    } catch (e: unknown) {
      apply(character.id, before);
      notify.errorNotify(apiErrorMessage(e));
    }
  }

  return { toggleTorch };
}
