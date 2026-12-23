import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { CampaignStore } from 'src/stores/campaign';
import session from 'src/plugin/localStorage';
import type { ChatMessageDto } from 'src/interfaces/api/world/chatMessageDto';

export interface ChatMember { id: string; pseudo: string; color?: string | null }

/** Who speaks in the chat: members of the campaign, their colour, the name shown, the time. */
export function useChatMembers() {
  const { locale } = useI18n();
  const campaignStore = CampaignStore();
  const currentUserId = computed(() => session.getUser()?.id ?? null);

  const members = computed(() => (campaignStore.currentPlayers as unknown as ChatMember[]) ?? []);
  const players = computed(() => members.value.filter((p) => p.id && p.id !== currentUserId.value));

  function colorOfUser(userId: string | null | undefined): string | undefined {
    if (!userId) return undefined;
    const c = members.value.find((p) => p.id === userId)?.color;
    return c ? c : undefined;
  }
  function playerName(userId: string): string {
    return members.value.find((p) => p.id === userId)?.pseudo ?? '?';
  }
  function whoName(m: ChatMessageDto): string {
    return m.author?.name || m.senderPseudo || '?';
  }
  function whoStyle(m: ChatMessageDto) {
    const c = colorOfUser(m.author?.owner?.id) ?? colorOfUser(m.senderUserId);
    return c ? { color: c } : {};
  }
  function formatTime(iso: string): string {
    return new Date(iso).toLocaleTimeString(locale.value, { hour: '2-digit', minute: '2-digit' });
  }

  return { currentUserId, players, colorOfUser, playerName, whoName, whoStyle, formatTime };
}
