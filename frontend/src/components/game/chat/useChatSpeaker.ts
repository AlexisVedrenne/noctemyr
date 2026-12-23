import { computed, ref, watch, type ComputedRef } from 'vue';
import { CharacterStore } from 'src/stores/character';
import { TokenStore } from 'src/stores/token';
import session from 'src/plugin/localStorage';

/** Who the user speaks as: a character (id) or oneself (null). Players: their own characters; GM: any. */
export function useChatSpeaker(isMJ: ComputedRef<boolean>) {
  const tokenStore = TokenStore();
  const characterStore = CharacterStore();
  const currentUserId = computed(() => session.getUser()?.id ?? null);
  const myPseudo = computed(() => session.getUser()?.pseudo ?? '');

  const speakAs = ref<string | null>(null);
  const speakSearch = ref('');
  const speakChoices = computed(() => characterStore.currentCharacters.filter(
    (c) => isMJ.value || (!!c.owner?.id && c.owner.id === currentUserId.value),
  ));
  const speakGroups = computed(() => {
    const q = speakSearch.value.trim().toLowerCase();
    const list = q ? speakChoices.value.filter((c) => (c.name ?? '').toLowerCase().includes(q)) : speakChoices.value;
    if (!isMJ.value) return list.length ? [{ label: 'game.chatPanel.speakMine', items: list }] : [];
    const withPlayer = list.filter((c) => !!c.owner?.id);
    const others = list.filter((c) => !c.owner?.id);
    return [
      ...(withPlayer.length ? [{ label: 'game.chatPanel.speakPlayers', items: withPlayer }] : []),
      ...(others.length ? [{ label: 'game.chatPanel.speakNpcs', items: others }] : []),
    ];
  });
  const speakerName = computed(() => {
    const c = speakAs.value ? characterStore.currentCharacters.find((x) => x.id === speakAs.value) : null;
    return c?.name ?? myPseudo.value;
  });
  // Selecting one of your own tokens speaks as its character, deselecting as yourself (as before);
  // the GM picks the non-player characters in the list.
  watch(() => tokenStore.selected.tokenId, () => {
    const { tokenId, stageId } = tokenStore.selected;
    const token = tokenId && stageId ? tokenStore.getTokensByStage(stageId).find((x) => x.id === tokenId) : null;
    const owner = token?.character?.owner?.id ?? null;
    speakAs.value = owner && owner === currentUserId.value ? (token?.character?.id ?? null) : null;
  }, { immediate: true });
  // A character that left the campaign: back to oneself.
  watch(speakChoices, (list) => { if (speakAs.value && !list.some((c) => c.id === speakAs.value)) speakAs.value = null; });

  return { myPseudo, speakAs, speakSearch, speakChoices, speakGroups, speakerName };
}
