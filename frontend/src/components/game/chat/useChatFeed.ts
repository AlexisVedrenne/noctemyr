import { computed, nextTick, ref, watch } from 'vue';
import { ChatStore } from 'src/stores/chat';
import { useReducedMotion } from 'src/composables/ui/useReducedMotion';
import session from 'src/plugin/localStorage';

export type ChatFilter = 'all' | 'rolls' | 'messages' | 'secrets';
export const CHAT_FILTERS: { value: ChatFilter; label: string }[] = [
  { value: 'all', label: 'game.chatPanel.filterAll' },
  { value: 'rolls', label: 'game.chatPanel.filterRolls' },
  { value: 'messages', label: 'game.chatPanel.filterMessages' },
  { value: 'secrets', label: 'game.chatPanel.filterSecrets' },
];

/** Messages shown (filter, grouping) and the scroll of the list: it follows the end, unless reading older messages. */
export function useChatFeed() {
  const chatStore = ChatStore();
  const { reduced } = useReducedMotion();
  const currentUserId = computed(() => session.getUser()?.id ?? null);

  const rollFilter = ref<ChatFilter>('all');
  function setFilter(f: ChatFilter) {
    rollFilter.value = f;
    unread.value = 0;
    void nextTick(() => toBottom(false));
  }

  const filteredMessages = computed(() => {
    const all = chatStore.messages;
    switch (rollFilter.value) {
      // Rolls and combat lines (initiative, damage) together.
      case 'rolls': return all.filter((m) => m.messageType >= 1 && m.messageType <= 5);
      case 'messages': return all.filter((m) => m.messageType === 0);
      // Whispers, secret rolls (and their notices), GM-only combat lines.
      case 'secrets': return all.filter((m) => !!m.targetUserId || m.messageType === 2 || m.messageType === 3 || m.messageType === 5);
      default: return all;
    }
  });

  // Text messages in a row from the same speaker (same author, same recipient, < 2 min): one header.
  const GROUP_MS = 2 * 60 * 1000;
  const items = computed(() => filteredMessages.value.map((msg, i, arr) => {
    const prev = arr[i - 1];
    const cont = !!prev && msg.messageType === 0 && prev.messageType === 0
      && prev.senderUserId === msg.senderUserId
      && (prev.author?.id ?? null) === (msg.author?.id ?? null)
      && (prev.targetUserId ?? null) === (msg.targetUserId ?? null)
      && new Date(msg.createdAt).getTime() - new Date(prev.createdAt).getTime() < GROUP_MS;
    return { msg, cont };
  }));

  const listRef = ref<HTMLElement | null>(null);
  const atBottom = ref(true);
  const unread = ref(0);
  function onScroll() {
    const el = listRef.value;
    if (!el) return;
    atBottom.value = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
    if (atBottom.value) unread.value = 0;
  }
  function toBottom(smooth: boolean) {
    const el = listRef.value;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: smooth && !reduced.value ? 'smooth' : 'auto' });
    atBottom.value = true;
    unread.value = 0;
  }
  watch(() => filteredMessages.value.length, (n, before) => {
    const last = filteredMessages.value[n - 1];
    const mine = !!last && last.senderUserId === currentUserId.value;
    if (atBottom.value || mine || before === 0) void nextTick(() => toBottom(false));
    else if (n > before) unread.value += n - before;
  });

  return { rollFilter, setFilter, items, listRef, unread, onScroll, toBottom };
}
