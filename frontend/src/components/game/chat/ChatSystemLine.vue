<template>
  <div class="chat-sys" :class="{ 'chat-sys--gm': message.messageType === 5 }">
    <q-icon name="mdi-sword-cross" size="14px" class="chat-sys-icon" />
    <span class="chat-sys-text">{{ message.content }}</span>
    <span v-if="message.messageType === 5" class="chat-tag chat-tag--secret">{{ t('game.chatPanel.gmOnly') }}</span>
    <time class="chat-time">{{ formatTime(message.createdAt) }}</time>
    <button v-if="isMJ" type="button" class="chat-del" :aria-label="t('game.chatPanel.deleteBtn')" @click="emit('delete')">
      <q-icon name="mdi-delete-outline" size="15px" />
    </button>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import type { ChatMessageDto } from 'src/interfaces/api/world/chatMessageDto';
import { useChatMembers } from './useChatMembers';

/** Combat line: initiative, damage, healing (type 5: the GM only). */
defineProps<{ message: ChatMessageDto; isMJ: boolean }>();
const emit = defineEmits<{ delete: [] }>();

const { t } = useI18n();
const { formatTime } = useChatMembers();
</script>

<style scoped src="./chat.css"></style>

<style scoped>
.chat-sys:hover .chat-del { opacity: 1; }
/* Combat lines */
.chat-sys { display: flex; align-items: center; gap: 8px; padding: 4px 10px; border: 1px solid var(--line-soft); border-radius: 99px; color: var(--ink-muted); font-size: 0.6875rem; }
.chat-sys-icon { color: #FCA5A5; flex-shrink: 0; }
.chat-sys-text { flex: 1; min-width: 0; }
.chat-sys--gm { border-style: dashed; }
.chat-sys .chat-del { margin-left: 0; width: 20px; height: 20px; }
</style>
