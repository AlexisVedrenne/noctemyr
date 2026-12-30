import { computed, ref, watch, type Ref } from 'vue';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import { CharacterStore } from 'src/stores/character';
import type { QuickSubject } from './useQuickActions';

interface Options {
  isMJ: Readonly<Ref<boolean>>;
  currentUserId: Readonly<Ref<string | null>>;
  tokens: Readonly<Ref<TokenDto[]>>;
  selectedToken: Readonly<Ref<TokenDto | null>>;
}

/**
 * Whose shortcut bar on the map: the selected token when the user controls it; otherwise a player keeps the bar of
 * their own character (no token selected, or someone else's).
 */
export function useQuickSubject({ isMJ, currentUserId, tokens, selectedToken }: Options) {
  const characterStore = CharacterStore();
  const mine = computed(() => characterStore.currentCharacters.filter((c) => !!currentUserId.value && c.owner?.id === currentUserId.value));

  // A player with several characters: the last one they selected.
  const lastId = ref<string | null>(null);
  watch(() => selectedToken.value?.character?.id, (id) => {
    if (id && mine.value.some((c) => c.id === id)) lastId.value = id;
  }, { immediate: true });

  return computed<QuickSubject | null>(() => {
    const selected = selectedToken.value;
    if (selected?.character && (isMJ.value || selected.character.owner?.id === currentUserId.value))
      return { character: selected.character, token: selected };
    if (isMJ.value) return null;
    const character = mine.value.find((c) => c.id === lastId.value) ?? mine.value[0];
    if (!character) return null;
    return { character, token: tokens.value.find((tk) => tk.character?.id === character.id) ?? null };
  });
}
