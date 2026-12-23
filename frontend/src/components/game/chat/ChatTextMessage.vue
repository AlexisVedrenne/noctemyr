<template>
  <div class="chat-msg" :class="{ 'chat-msg--cont': cont, 'chat-msg--whisper': !!message.targetUserId }">
    <div v-if="!cont" class="chat-msg-head">
      <span class="chat-who" :style="whoStyle(message)">{{ whoName(message) }}</span>
      <span v-if="message.author?.name" class="chat-pseudo">{{ message.senderPseudo }}</span>
      <time class="chat-time">{{ formatTime(message.createdAt) }}</time>
      <span v-if="message.targetUserId" class="chat-to">
        <q-icon name="mdi-lock-outline" size="11px" />
        {{ message.targetUserId === currentUserId ? t('game.chatPanel.whisperToYou') : t('game.chatPanel.whisperTo', { name: playerName(message.targetUserId) }) }}
      </span>
    </div>
    <div class="chat-msg-body">
      <div class="chat-text" v-html="renderChatMarkdown(message.content)" />
      <button v-if="isMJ" type="button" class="chat-del" :aria-label="t('game.chatPanel.deleteBtn')" @click="emit('delete')">
        <q-icon name="mdi-delete-outline" size="15px" />
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { renderChatMarkdown } from 'src/utils/chatMarkdown';
import type { ChatMessageDto } from 'src/interfaces/api/world/chatMessageDto';
import { useChatMembers } from './useChatMembers';

/** Text message or whisper; `cont` = follows one of the same speaker, no header. */
defineProps<{ message: ChatMessageDto; cont: boolean; isMJ: boolean }>();
const emit = defineEmits<{ delete: [] }>();

const { t } = useI18n();
const { currentUserId, playerName, whoName, whoStyle, formatTime } = useChatMembers();
</script>

<style scoped src="./chat.css"></style>

<style scoped>
.chat-pseudo { font-size: 0.625rem; color: var(--ink-muted); }
.chat-msg:hover .chat-del { opacity: 1; }
/* Text messages */
.chat-msg { display: flex; flex-direction: column; gap: 2px; }
.chat-msg--cont { margin-top: -6px; }
.chat-msg-head { display: flex; align-items: baseline; flex-wrap: wrap; gap: 6px; }
.chat-msg-body { display: flex; align-items: flex-start; gap: 6px; }
.chat-text { flex: 1; min-width: 0; line-height: 1.5; word-break: break-word; color: var(--ink); }
.chat-text :deep(p) { margin: 0; }
.chat-text :deep(a) { color: var(--gold); }
.chat-text :deep(code) { padding: 0 4px; border-radius: 3px; background: var(--night-0); font-family: var(--font-mono); }
.chat-msg--whisper { padding-left: 10px; border-left: 2px solid var(--info); }
.chat-msg--whisper .chat-text { color: #D6E2FB; }
.chat-to { display: inline-flex; align-items: center; gap: 3px; font-size: 0.6875rem; color: var(--info); }
</style>
