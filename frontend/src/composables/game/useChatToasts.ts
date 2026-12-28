import { ref, watch, type Ref } from 'vue';
import { realtime } from 'src/boot/realtime';
import { CampaignStore } from 'src/stores/campaign';
import { ChatStore } from 'src/stores/chat';
import session from 'src/plugin/localStorage';
import { useDiceSound } from 'src/composables/audio/useDiceSound';
import type { ChatMessageDto } from 'src/interfaces/api/world/chatMessageDto';

export interface ChatToast {
  id: string
  sender: string
  messageType: number
  content: string
  diceFormula?: string | null
  diceDetails?: string | null
  diceTotal?: number | null
  diceLabel?: string | null
  targetUserId?: string | null
  whisperTargetName?: string | null
  /** Colour of the player who wrote it (their character's player, else the sender). */
  color?: string | null
}

/**
 * Incoming chat messages on the game page: store them, play the dice sound and show a
 * toast when the floating chat is not visible.
 *
 * Registers the `onMessageCreated` realtime handler when called: it must be called during
 * setup at the same point as before (handlers are merged, the last registration wins).
 */
export function useChatToasts(chatOpen: Ref<boolean>) {
  const campaign = CampaignStore();
  const chatStore = ChatStore();
  const { playDiceSound } = useDiceSound();

  const chatToasts = ref<ChatToast[]>([])
  const toastTimers = new Map<string, ReturnType<typeof setTimeout>>()
  /** Messages already handled: a copy would be a second toast with the same key, which Vue never takes off the page. */
  const received = new Set<string>()

  // The chat is a sidebar tab: opening it reads everything (toasts and badge cleared).
  watch(chatOpen, (val) => {
    if (val) { toastTimers.forEach(clearTimeout); toastTimers.clear(); chatToasts.value = [] }
  })

  function showChatToast(msg: ChatMessageDto) {
    const sender = msg.author?.name ?? msg.senderPseudo ?? '?'
    const all = (campaign.currentPlayers as unknown as { id: string; pseudo?: string; color?: string | null }[]) ?? []
    const colorOf = (id: string | null | undefined) => (id ? all.find(p => p.id === id)?.color || null : null)
    const whisperTargetName = msg.targetUserId ? (all.find(p => p.id === msg.targetUserId)?.pseudo ?? '?') : null
    const toast: ChatToast = {
      id: msg.id,
      sender,
      messageType: msg.messageType,
      content: msg.content,
      diceFormula: msg.diceFormula ?? null,
      diceDetails: msg.diceDetails ?? null,
      diceTotal: msg.diceTotal ?? null,
      diceLabel: msg.diceLabel ?? null,
      targetUserId: msg.targetUserId ?? null,
      whisperTargetName,
      color: colorOf(msg.author?.owner?.id) ?? colorOf(msg.senderUserId),
    }
    chatToasts.value = [...chatToasts.value.slice(-2), toast]
    toastTimers.set(msg.id, setTimeout(() => dismissChatToast(msg.id), 6000))
  }
  function dismissChatToast(id: string) {
    chatToasts.value = chatToasts.value.filter(t => t.id !== id)
    const t = toastTimers.get(id); if (t) { clearTimeout(t); toastTimers.delete(id) }
  }
  function onChatMessageCreated(campaignId: string, msg: ChatMessageDto) {
    if (campaignId !== campaign.currentCampaignId || received.has(msg.id)) return
    received.add(msg.id)
    if (msg.messageType === 3) {
      playDiceSound()
      // Roller already sees the full result (type 2) — skip the masked notification for them
      if (msg.senderUserId !== session.getUser()?.id) {
        chatStore.addMessage(msg)
        if (!chatOpen.value) showChatToast(msg)
      }
      return
    }
    chatStore.addMessage(msg)
    if (msg.messageType === 1 || msg.messageType === 2) playDiceSound()
    if (!chatOpen.value) showChatToast(msg)
  }
  realtime.setHandlers({ onMessageCreated: onChatMessageCreated })

  return { chatToasts, dismissChatToast };
}
