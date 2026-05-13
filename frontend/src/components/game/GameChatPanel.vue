<template>
  <div class="chat-panel">
    <!-- Messages -->
    <q-scroll-area ref="scrollAreaRef" class="chat-messages">
      <div class="q-pa-sm chat-messages-inner">
        <div v-if="chatStore.loading" class="text-center q-py-md">
          <q-spinner color="accent" size="24px" />
        </div>
        <div v-else-if="filteredMessages.length === 0" class="chat-empty">
          Aucun message pour l'instant.
        </div>
        <div
          v-for="msg in filteredMessages"
          :key="msg.id"
          :class="[
            'chat-message',
            { 'chat-message--roll': msg.messageType === 1,
              'chat-message--secret': msg.messageType === 2,
              'chat-message--whisper': !!msg.targetUserId }
          ]"
        >
          <div class="chat-author-block">
            <span class="chat-author">{{ msg.author?.name ? msg.author.name : msg.senderPseudo }}</span>
            <span v-if="msg.author" class="chat-pseudo">{{ msg.author?.name ? msg.senderPseudo : "" }}</span>
          </div>
          <!-- Whisper badge contextuel -->
          <span v-if="msg.targetUserId" class="chat-whisper-badge">
            <q-icon name="lock" size="10px" />
            <span v-if="msg.targetUserId === currentUserId">chuchoté à vous</span>
            <span v-else>→ {{ whisperTargetName(msg.targetUserId) }}</span>
          </span>
          <!-- Secret roll badge -->
          <span v-if="msg.messageType === 2" class="chat-secret-badge">
            <q-icon name="mdi-eye-off" size="10px" /> secret
          </span>
          <span class="chat-time">{{ formatTime(msg.createdAt) }}</span>
          <q-btn
            v-if="isMJ"
            flat dense round
            icon="mdi-delete"
            color="negative"
            size="10px"
            class="chat-delete-btn"
            @click.stop="chatStore.deleteMessage(msg.id)"
          />

          <!-- Dice roll / secret roll display -->
          <template v-if="msg.messageType === 1 || msg.messageType === 2">
            <div class="dice-roll">
              <span class="dice-formula">
                🎲 {{ msg.diceFormula }}
                <span v-if="msg.diceLabel" class="dice-label-tag">{{ msg.diceLabel }}</span>
              </span>
              <div class="dice-dice-row">
                <span
                  v-for="(die, i) in parseDiceDetails(msg.diceDetails)"
                  :key="i"
                  class="dice-die"
                  :class="{
                    'dice-die--crit': msg.diceFormula?.startsWith('1d20') && die === 20,
                    'dice-die--fail': msg.diceFormula?.startsWith('1d20') && die === 1,
                  }"
                >{{ die }}</span>
              </div>
              <span class="dice-total" :class="{
                'dice-total--crit': isCrit(msg),
                'dice-total--fail': isFumble(msg),
              }">= {{ msg.diceTotal }}</span>
            </div>
          </template>
          <div v-else class="chat-content" v-html="renderMarkdown(msg.content)"></div>
        </div>
      </div>
    </q-scroll-area>

    <q-separator color="white" style="opacity: 0.08" />

    <!-- Filter bar -->
    <div class="chat-filter-bar q-px-sm q-py-xs row items-center q-gutter-xs">
      <q-btn dense flat no-caps size="sm" :color="rollFilter === 'all' ? 'accent' : 'grey-6'" label="Tout" @click="rollFilter = 'all'" />
      <q-btn dense flat no-caps size="sm" :color="rollFilter === 'rolls' ? 'deep-purple-4' : 'grey-6'" icon="mdi-dice-multiple" label="Jets" @click="rollFilter = 'rolls'" />
      <q-btn dense flat no-caps size="sm" :color="rollFilter === 'messages' ? 'positive' : 'grey-6'" icon="chat" label="Messages" @click="rollFilter = 'messages'" />
    </div>

    <q-separator color="white" style="opacity: 0.08" />

    <!-- Whisper selector -->
    <div class="chat-whisper-row q-px-sm q-py-xs row items-center q-gutter-xs">
      <q-icon name="lock" size="14px" :color="whisperTarget ? 'amber-5' : 'grey-6'" />
      <q-select
        v-model="whisperTarget"
        :options="players"
        option-label="pseudo"
        dense dark borderless
        clearable
        placeholder="Chuchoter à..."
        class="whisper-select col"
      >
        <template #option="scope">
          <q-item v-bind="scope.itemProps">
            <q-item-section>
              <q-item-label>{{ scope.opt.pseudo }}</q-item-label>
            </q-item-section>
          </q-item>
        </template>
        <template #selected>
          <span v-if="whisperTarget" class="text-amber-5 text-caption">→ {{ whisperTarget.pseudo }}</span>
          <span v-else class="text-grey-6 text-caption">Message public</span>
        </template>
      </q-select>
    </div>

    <q-separator color="white" style="opacity: 0.08" />

    <!-- Input -->
    <q-card-actions class="q-pa-sm chat-input-row">
      <q-input
        v-model="message"
        dense dark borderless
        class="chat-input col"
        :placeholder="whisperTarget ? `Chuchoter à ${whisperTarget.pseudo}...` : 'Envoyer un message...'"
        autogrow
        :max-height="80"
        @keydown.enter.prevent="onEnter"
      />
      <q-btn flat dense round icon="send" :color="whisperTarget ? 'amber-5' : 'positive'" :disable="!canSend" class="chat-send-btn" @click="sendMessage" />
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
import type { OwnerDto } from 'src/interfaces/api/user/ownerDto';

const props = defineProps<{ isMJ?: boolean }>();
const { isMJ } = props;

const chatStore = ChatStore();
const campaignStore = CampaignStore();
const tokenStore = TokenStore();

const message = ref('');
const scrollAreaRef = ref<InstanceType<typeof QScrollArea> | null>(null);
const rollFilter = ref<'all' | 'rolls' | 'messages'>('all');
const whisperTarget = ref<OwnerDto | null>(null);

const currentUserId = computed(() => session.getUser()?.id ?? null);

const players = computed<OwnerDto[]>(() => {
  const all = (campaignStore.currentPlayers as unknown as OwnerDto[]) ?? [];
  return all.filter((p) => p.id && p.id !== currentUserId.value);
});

const filteredMessages = computed(() => {
  if (rollFilter.value === 'rolls') return chatStore.messages.filter((m) => m.messageType === 1 || m.messageType === 2);
  if (rollFilter.value === 'messages') return chatStore.messages.filter((m) => m.messageType === 0);
  return chatStore.messages;
});

const selectedCharacterId = computed<string | null>(() => {
  const tokenId = tokenStore.selected.tokenId;
  const stageId = tokenStore.selected.stageId;
  if (!stageId || !tokenId) return null;
  const token = tokenStore.getTokensByStage(stageId).find((t) => t.id === tokenId);
  const ownerId = token?.character?.owner?.id ?? null;
  return ownerId && ownerId === currentUserId.value ? (token?.character?.id ?? null) : null;
});

const canSend = computed(() => message.value.trim().length > 0);

function whisperTargetName(targetId: string): string {
  const all = (campaignStore.currentPlayers as unknown as { id: string; pseudo?: string }[]) ?? [];
  return all.find((p) => p.id === targetId)?.pseudo ?? '?';
}

function parseDiceDetails(json: string | null | undefined): number[] {
  if (!json) return [];
  try { return JSON.parse(json) as number[]; } catch { return []; }
}

function isCrit(msg: { diceFormula?: string | null | undefined; diceDetails?: string | null | undefined }): boolean {
  if (!msg.diceFormula?.startsWith('1d20')) return false;
  const rolls = parseDiceDetails(msg.diceDetails);
  return rolls.length === 1 && rolls[0] === 20;
}

function isFumble(msg: { diceFormula?: string | null | undefined; diceDetails?: string | null | undefined }): boolean {
  if (!msg.diceFormula?.startsWith('1d20')) return false;
  const rolls = parseDiceDetails(msg.diceDetails);
  return rolls.length === 1 && rolls[0] === 1;
}

function renderMarkdown(text: string): string {
  const escaped = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return escaped
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>');
}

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
  await chatStore.sendMessage(content, campaignStore.currentCampaignId, selectedCharacterId.value, whisperTarget.value?.id ?? null);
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
  if (cid) {
    await chatStore.fetchByCampaign(cid);
    await campaignStore.fetchAllPlayerInCampaign();
  }
  scrollToBottom();
  realtime.setHandlers({ onMessageCreated, onMessageDeleted });
});

onBeforeUnmount(() => {
  chatStore.clear();
});

async function quickRoll(formula: string, secret = false) {
  if (!campaignStore.currentCampaignId) return;
  const prefix = secret ? '/sr' : '/r';
  await chatStore.sendMessage(`${prefix} ${formula}`, campaignStore.currentCampaignId, selectedCharacterId.value, null);
}

defineExpose({ quickRoll });
</script>

<style scoped lang="scss">
.chat-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: transparent;
}

.chat-messages {
  flex: 1 1 300px;
  min-height: 300px;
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
  position: relative;

  &:hover {
    background: rgba(30, 41, 59, 0.75);

    .chat-delete-btn { opacity: 1; }
  }
}

.chat-delete-btn {
  margin-left: auto;
  opacity: 0;
  transition: opacity 150ms ease;
}

.chat-message--roll {
  border-color: rgba(139, 92, 246, 0.3);
  background: rgba(139, 92, 246, 0.08);
}

.chat-message--whisper {
  border-color: rgba(251, 191, 36, 0.3);
  background: rgba(251, 191, 36, 0.05);
  font-style: italic;
}

.chat-message--secret {
  border-color: rgba(99, 102, 241, 0.3);
  background: rgba(15, 10, 30, 0.6);
  opacity: 0.88;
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

.chat-whisper-badge {
  font-size: 10px;
  color: #fbbf24;
  font-family: 'Plus Jakarta Sans', sans-serif;
  display: flex;
  align-items: center;
  gap: 2px;
}

.chat-secret-badge {
  font-size: 10px;
  color: #818cf8;
  font-family: 'Plus Jakarta Sans', sans-serif;
  display: flex;
  align-items: center;
  gap: 2px;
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

.chat-filter-bar {
  background: rgba(15, 23, 42, 0.3);
}

.chat-whisper-row {
  background: rgba(15, 23, 42, 0.3);
}

.whisper-select {
  font-size: 12px;

  :deep(.q-field__native) {
    color: #F8FAFC;
    font-size: 12px;
    padding: 0;
    min-height: unset;
  }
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
}

.dice-roll {
  width: 100%;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 2px;
}

.dice-formula {
  font-size: 12px;
  color: rgba(248, 250, 252, 0.5);
  font-family: 'Plus Jakarta Sans', sans-serif;
}

.dice-dice-row {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.dice-die {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 24px;
  height: 24px;
  padding: 0 4px;
  border-radius: 4px;
  background: rgba(139, 92, 246, 0.25);
  border: 1px solid rgba(139, 92, 246, 0.5);
  color: #e9d5ff;
  font-size: 12px;
  font-weight: 600;
  font-family: 'Plus Jakarta Sans', sans-serif;
}

.dice-label-tag {
  display: inline-block;
  margin-left: 4px;
  padding: 0 5px;
  border-radius: 4px;
  background: rgba(139, 92, 246, 0.15);
  color: #c4b5fd;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.04em;
  vertical-align: middle;
}

.dice-die--crit {
  background: rgba(251, 191, 36, 0.3);
  border-color: rgba(251, 191, 36, 0.7);
  color: #fde68a;
}

.dice-die--fail {
  background: rgba(239, 68, 68, 0.25);
  border-color: rgba(239, 68, 68, 0.6);
  color: #fca5a5;
}

.dice-total {
  font-size: 18px;
  font-weight: 700;
  color: #a78bfa;
  font-family: 'Plus Jakarta Sans', sans-serif;
  margin-left: auto;

  &--crit { color: #fbbf24; text-shadow: 0 0 8px rgba(251, 191, 36, 0.5); }
  &--fail { color: #ef4444; }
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
