<template>
  <div class="chat-panel">
    <!-- Messages -->
    <q-scroll-area ref="scrollAreaRef" class="chat-messages">
      <div class="q-pa-sm chat-messages-inner">
        <div v-if="chatStore.loading" class="text-center q-py-md">
          <q-spinner color="accent" size="24px" />
        </div>
        <div v-else-if="chatStore.messages.length === 0" class="chat-empty">
          Aucun message pour l'instant.
        </div>
        <div
          v-for="msg in chatStore.messages"
          :key="msg.id"
          class="chat-message"
        >
          <div class="chat-author-block">
            <span class="chat-author">{{ msg.author?.name ?? msg.senderPseudo }}</span>
            <span v-if="msg.author" class="chat-pseudo">{{ msg.senderPseudo }}</span>
          </div>
          <span class="chat-time">{{ formatTime(msg.createdAt) }}</span>
          <div class="chat-content">{{ msg.content }}</div>
        </div>
      </div>
    </q-scroll-area>

    <q-separator color="white" style="opacity: 0.08" />

    <!-- Input -->
    <q-card-actions class="q-pa-sm chat-input-row">
      <q-input
        v-model="message"
        dense
        dark
        borderless
        class="chat-input col"
        placeholder="Envoyer un message..."
        autogrow
        :max-height="80"
        @keydown.enter.prevent="onEnter"
      />
      <q-btn
        flat
        dense
        round
        icon="send"
        color="positive"
        :disable="!canSend"
        class="chat-send-btn"
        @click="sendMessage"
      />
    </q-card-actions>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, nextTick, watch } from 'vue';
import { ChatStore } from 'src/stores/chat';
import { CampaignStore } from 'src/stores/campaign';
import { TokenStore } from 'src/stores/token';
import { realtime } from 'src/boot/realtime';
import session from 'src/plugin/localStorage';
import type { QScrollArea } from 'quasar';
import type { ChatMessageDto } from 'src/interfaces/api/world/chatMessageDto';

const chatStore = ChatStore();
const campaignStore = CampaignStore();
const tokenStore = TokenStore();

const message = ref('');
const scrollAreaRef = ref<InstanceType<typeof QScrollArea> | null>(null);

const currentUserId = computed(() => session.getUser()?.id ?? null);

const selectedCharacterId = computed<string | null>(() => {
  const tokenId = tokenStore.selected.tokenId;
  const stageId = tokenStore.selected.stageId;
  if (!stageId || !tokenId) return null;
  const token = tokenStore.getTokensByStage(stageId).find((t) => t.id === tokenId);
  const ownerId = token?.character?.owner?.id ?? null;
  return ownerId && ownerId === currentUserId.value ? (token?.character?.id ?? null) : null;
});

const canSend = computed(() => message.value.trim().length > 0);

function formatTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

function scrollToBottom() {
  void nextTick(() => {
    const el = scrollAreaRef.value?.getScrollTarget();
    if (el) el.scrollTop = el.scrollHeight;
  });
}

async function sendMessage() {
  if (!canSend.value || !campaignStore.currentCampaignId) return;
  const content = message.value.trim();
  message.value = '';
  await chatStore.sendMessage(content, campaignStore.currentCampaignId, selectedCharacterId.value);
}

function onEnter(e: KeyboardEvent) {
  if (e.shiftKey) return;
  void sendMessage();
}

function onMessageCreated(campaignId: string, msg: ChatMessageDto) {
  if (campaignId !== campaignStore.currentCampaignId) return;
  chatStore.addMessage(msg);
  scrollToBottom();
}

function onMessageDeleted(_campaignId: string, messageId: string) {
  chatStore.removeMessage(messageId);
}

watch(() => chatStore.messages.length, scrollToBottom);

onMounted(async () => {
  const cid = campaignStore.currentCampaignId;
  if (cid) await chatStore.fetchByCampaign(cid);
  scrollToBottom();
  realtime.setHandlers({ onMessageCreated, onMessageDeleted });
});

onBeforeUnmount(() => {
  chatStore.clear();
});
</script>

<style scoped lang="scss">
.chat-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: transparent;
}

.chat-messages {
  flex: 1 1 340px;
  min-height: 340px;
}

.chat-messages-inner {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.chat-empty {
  color: rgba(248, 250, 252, 0.3);
  font-size: 13px;
  text-align: center;
  padding: 24px 0;
}

.chat-message {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 6px;
  padding: 6px 8px;
  border-radius: 8px;
  background: rgba(30, 41, 59, 0.5);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.06);
  transition: background 200ms ease;

  &:hover {
    background: rgba(30, 41, 59, 0.75);
  }
}

.chat-author-block {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.chat-author {
  font-weight: 600;
  font-size: 13px;
  color: #22C55E;
  font-family: 'Plus Jakarta Sans', sans-serif;
}

.chat-pseudo {
  font-size: 10px;
  color: rgba(248, 250, 252, 0.4);
  font-family: 'Plus Jakarta Sans', sans-serif;
}

.chat-time {
  font-size: 11px;
  color: rgba(248, 250, 252, 0.35);
  font-family: 'Plus Jakarta Sans', sans-serif;
}

.chat-content {
  width: 100%;
  font-size: 13px;
  color: #F8FAFC;
  line-height: 1.5;
  font-family: 'Plus Jakarta Sans', sans-serif;
  word-break: break-word;
}

.chat-input-row {
  gap: 4px;
  align-items: flex-end;
}

.chat-input {
  background: rgba(15, 23, 42, 0.6);
  border-radius: 8px;
  padding: 2px 10px;
  backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.08);
  transition: border-color 200ms ease;

  &:focus-within {
    border-color: rgba(34, 197, 94, 0.4);
  }

  :deep(.q-field__native) {
    color: #F8FAFC;
    font-size: 13px;
    font-family: 'Plus Jakarta Sans', sans-serif;
  }

  :deep(textarea) {
    color: #F8FAFC;
    font-size: 13px;
  }

  :deep(.q-field__before),
  :deep(.q-field__after) {
    color: rgba(248, 250, 252, 0.4);
  }
}

.chat-send-btn {
  cursor: pointer;
  transition: opacity 200ms ease, transform 200ms ease;

  &:not(:disabled):hover {
    opacity: 0.85;
    transform: scale(1.1);
  }

  &:disabled {
    opacity: 0.3;
  }
}
</style>
