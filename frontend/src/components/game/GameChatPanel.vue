<template>
  <div class="chat-panel">
    <!-- Messages -->
    <q-scroll-area ref="scrollAreaRef" class="chat-messages">
      <div class="q-pa-sm chat-messages-inner">
        <div v-if="chatStore.loading" class="text-center q-py-md">
          <q-spinner color="primary" size="24px" />
        </div>
        <div v-else-if="filteredMessages.length === 0" class="chat-empty">
          {{ $t('game.chatPanel.empty') }}
        </div>
        <div
          v-for="msg in filteredMessages"
          :key="msg.id"
          :class="[
            'chat-message',
            { 'chat-message--roll': msg.messageType === 1,
              'chat-message--secret': msg.messageType === 2,
              'chat-message--combat': msg.messageType === 4 || msg.messageType === 5,
              'chat-message--whisper': !!msg.targetUserId }
          ]"
        >
          <div class="chat-author-block">
            <span
              class="chat-author"
              :style="senderColor(msg) ? { color: senderColor(msg) } : {}"
            >{{ msg.author?.name ? msg.author.name : msg.senderPseudo }}</span>
            <span v-if="msg.author" class="chat-pseudo">{{ msg.author?.name ? msg.senderPseudo : "" }}</span>
          </div>
          <!-- Whisper badge -->
          <span v-if="msg.targetUserId" class="chat-whisper-badge">
            <q-icon name="mdi-lock-outline" size="10px" />
            <span v-if="msg.targetUserId === currentUserId">{{ $t('game.chatPanel.whisperToYou') }}</span>
            <span v-else>→ {{ whisperTargetName(msg.targetUserId) }}</span>
          </span>
          <!-- Secret roll badge -->
          <span v-if="msg.messageType === 2 || msg.messageType === 3" class="chat-secret-badge">
            <q-icon name="mdi-eye-off" size="10px" /> {{ $t('game.chat.toast.secret') }}
          </span>
          <!-- Combat HP log hidden from players -->
          <span v-if="msg.messageType === 5" class="chat-secret-badge">
            <q-icon name="mdi-eye-off" size="10px" /> {{ $t('game.chatPanel.gmOnly') }}
          </span>
          <span class="chat-time">{{ formatTime(msg.createdAt) }}</span>
          <q-btn
            v-if="isMJ"
            flat dense round
            icon="mdi-delete"
            color="red-4"
            size="10px"
            class="chat-delete-btn"
            :aria-label="$t('game.chatPanel.deleteBtn')"
            @click.stop="confirmDelete(msg)"
          />

          <!-- Dice roll / secret roll display -->
          <template v-if="msg.messageType === 1 || msg.messageType === 2">
            <div class="dice-roll">
              <span class="dice-formula">
                🎲 {{ msg.diceFormula }}
                <span v-if="msg.diceLabel" class="dice-label-tag">{{ cleanDiceLabel(msg.diceLabel) }}</span>
              </span>
              <div class="dice-dice-row">
                <span
                  v-for="(die, i) in parseDiceDetails(msg.diceDetails)"
                  :key="i"
                  class="dice-die"
                  :class="{
                    'dice-die--crit':    msg.diceFormula?.startsWith('1d20') && die === 20,
                    'dice-die--fail':    msg.diceFormula?.startsWith('1d20') && die === 1,
                    'dice-die--success': isD10Roll(msg.diceFormula) && die >= 5,
                  }"
                >{{ die }}</span>
              </div>
              <div v-if="isD10Roll(msg.diceFormula)" class="dice-successes">
                <template v-if="extractResistance(msg.diceLabel) > 0">
                  <q-icon name="mdi-star" size="11px" color="amber-5" />
                  {{ countSuccesses(parseDiceDetails(msg.diceDetails)) }} {{ $t('game.chat.toast.successes') }}
                  <span class="resist-deduction">− {{ extractResistance(msg.diceLabel) }} {{ $t('game.chatPanel.resistance') }}</span>
                  =
                  <span :class="Math.max(0, countSuccesses(parseDiceDetails(msg.diceDetails)) - extractResistance(msg.diceLabel)) > 0 ? 'text-amber-4' : 'text-red-5'">
                    {{ Math.max(0, countSuccesses(parseDiceDetails(msg.diceDetails)) - extractResistance(msg.diceLabel)) }} {{ $t('game.chatPanel.effective') }}
                  </span>
                </template>
                <template v-else>
                  <q-icon name="mdi-star" size="11px" color="amber-5" />
                  {{ countSuccesses(parseDiceDetails(msg.diceDetails)) }} {{ $t('game.chat.toast.successes') }}
                  / {{ parseDiceDetails(msg.diceDetails).length }} {{ $t('game.chatPanel.dice') }}
                </template>
              </div>
              <span v-else class="dice-total" :class="{
                'dice-total--crit': isCrit(msg),
                'dice-total--fail': isFumble(msg),
              }">= {{ msg.diceTotal }}</span>
            </div>
          </template>
          <!-- Secret roll notification (type 3) — result hidden from non-roller -->
          <template v-else-if="msg.messageType === 3">
            <div class="dice-roll dice-roll--masked">
              <span class="dice-formula">🎲 {{ msg.diceFormula }}</span>
              <span class="dice-masked"><q-icon name="mdi-eye-off" size="11px" /> {{ $t('game.chat.toast.maskedResult') }}</span>
            </div>
          </template>
          <div v-else-if="msg.messageType === 4 || msg.messageType === 5" class="chat-content chat-combat-log">
            <q-icon name="mdi-sword-cross" size="12px" /> {{ msg.content }}
          </div>
          <div v-else class="chat-content" v-html="renderChatMarkdown(msg.content)"></div>
        </div>
      </div>
    </q-scroll-area>

    <div class="chat-divider" />

    <!-- Filter bar -->
    <div class="chat-filter-bar">
      <button
        class="filter-chip"
        :class="{ 'filter-chip--active': rollFilter === 'all' }"
        @click="rollFilter = 'all'"
      >{{ $t('game.chatPanel.filterAll') }}</button>
      <button
        class="filter-chip"
        :class="{ 'filter-chip--active': rollFilter === 'rolls' }"
        @click="rollFilter = 'rolls'"
      ><q-icon name="mdi-dice-multiple" size="12px" /> {{ $t('game.chatPanel.filterRolls') }}</button>
      <button
        class="filter-chip"
        :class="{ 'filter-chip--active': rollFilter === 'messages' }"
        @click="rollFilter = 'messages'"
      ><q-icon name="mdi-chat-outline" size="12px" /> {{ $t('game.chatPanel.filterMessages') }}</button>
    </div>

    <div class="chat-divider" />

    <!-- Whisper selector -->
    <div class="chat-whisper-row">
      <q-icon name="mdi-lock-outline" size="13px" :color="whisperTarget ? 'amber-4' : 'blue-grey-6'" />
      <q-select
        v-model="whisperTarget"
        :options="players"
        option-label="pseudo"
        dense dark borderless
        clearable
        :placeholder="$t('game.chatPanel.whisperPlaceholder')"
        :aria-label="$t('game.chatPanel.whisperLabel')"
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
          <span v-if="whisperTarget" class="whisper-target-label">→ {{ whisperTarget.pseudo }}</span>
          <span v-else class="whisper-public-label">{{ $t('game.chatPanel.publicMessage') }}</span>
        </template>
      </q-select>
    </div>

    <div class="chat-divider" />

    <!-- Input -->
    <div class="chat-input-row">
      <q-input
        v-model="message"
        dense dark borderless
        class="chat-input col"
        :aria-label="$t('game.chatPanel.inputLabel')"
        :placeholder="whisperTarget ? $t('game.chatPanel.whisperInputPlaceholder', { name: whisperTarget.pseudo }) : $t('game.chatPanel.inputPlaceholder')"
        autogrow
        :max-height="80"
        @keydown.enter.prevent="onEnter"
      />
      <q-btn
        flat dense round
        icon="mdi-send"
        :color="whisperTarget ? 'amber-4' : 'primary'"
        :disable="!canSend"
        :aria-label="$t('game.chatPanel.sendBtn')"
        class="chat-send-btn"
        @click="sendMessage"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, nextTick, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { ChatStore } from 'src/stores/chat';
import { CampaignStore } from 'src/stores/campaign';
import { TokenStore } from 'src/stores/token';
import { realtime } from 'src/boot/realtime';
import { useCampaignPermissions } from 'src/composables/useCampaignPermissions';
import session from 'src/plugin/localStorage';
import type { QScrollArea } from 'quasar';
import { Dialog } from 'quasar';
import notify from 'src/plugin/notify';
import { renderChatMarkdown } from 'src/utils/chatMarkdown';
import type { ChatMessageDto } from 'src/interfaces/api/world/chatMessageDto';
import ConfirmDeleteDialog from 'src/components/form/ConfirmDeleteDialog.vue';

const { t: $t, locale } = useI18n();

import type { OwnerDto } from 'src/interfaces/api/user/ownerDto';

const props = defineProps<{ isMJ?: boolean }>();
const { isMJ } = props;

const chatStore = ChatStore();
const campaignStore = CampaignStore();
const tokenStore = TokenStore();
const { canRollDice } = useCampaignPermissions();

const message = ref('');
const sending = ref(false);
const scrollAreaRef = ref<InstanceType<typeof QScrollArea> | null>(null);
const rollFilter = ref<'all' | 'rolls' | 'messages'>('all');
const whisperTarget = ref<OwnerDto | null>(null);

const currentUserId = computed(() => session.getUser()?.id ?? null);

const players = computed<OwnerDto[]>(() => {
  const all = (campaignStore.currentPlayers as unknown as OwnerDto[]) ?? [];
  return all.filter((p) => p.id && p.id !== currentUserId.value);
});

const filteredMessages = computed(() => {
  // Rolls and combat lines (initiative, damage) together.
  if (rollFilter.value === 'rolls') return chatStore.messages.filter((m) => m.messageType >= 1 && m.messageType <= 5);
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

function playerColorFor(userId: string | null | undefined): string | undefined {
  if (!userId) return undefined;
  const p = campaignStore.currentPlayers?.find((pl) => pl.id === userId);
  return (p?.color && p.color !== '') ? p.color : undefined;
}

function senderColor(msg: { author?: { owner?: { id?: string | null | undefined } | null | undefined } | null | undefined; senderUserId?: string | null | undefined }): string | undefined {
  return playerColorFor(msg.author?.owner?.id) ?? playerColorFor(msg.senderUserId);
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

function isD10Roll(formula: string | null | undefined): boolean {
  return /^\d+d10$/.test(formula ?? '');
}

function countSuccesses(details: number[]): number {
  return details.filter(d => d >= 5).length;
}

function cleanDiceLabel(label: string | null | undefined): string {
  return (label ?? '').replace(/·R:\d+$/, '');
}

function extractResistance(label: string | null | undefined): number {
  const match = (label ?? '').match(/·R:(\d+)$/);
  return match ? parseInt(match[1]!) : 0;
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString(locale.value, { hour: '2-digit', minute: '2-digit' });
}

const isDiceCommand = (content: string) => /^\/s?r(\s|$)/i.test(content);

function scrollToBottom() {
  void nextTick(() => {
    const el = scrollAreaRef.value?.getScrollTarget();
    if (el) el.scrollTop = el.scrollHeight;
  });
}

/** Sends; the text stays in the field until the server accepted it (refused formula, failure). */
async function sendMessage() {
  if (!canSend.value || sending.value || !campaignStore.currentCampaignId) return;
  const content = message.value.trim();
  if (!isMJ && isDiceCommand(content) && !canRollDice()) {
    notify.warningNotify($t('game.chatPanel.diceOff'));
    return;
  }
  sending.value = true;
  try {
    const sent = await chatStore.sendMessage(content, campaignStore.currentCampaignId, selectedCharacterId.value, whisperTarget.value?.id ?? null);
    if (sent && message.value.trim() === content) message.value = '';
  } finally {
    sending.value = false;
  }
}

function confirmDelete(msg: ChatMessageDto) {
  Dialog.create({
    component: ConfirmDeleteDialog,
    componentProps: {
      title: $t('game.chatPanel.deleteDialog.title'),
      message: $t('game.chatPanel.deleteDialog.msg', { name: msg.author?.name ?? msg.senderPseudo ?? '?' }),
      confirmLabel: $t('game.chatPanel.deleteDialog.confirmBtn'),
    },
  }).onOk(() => { void chatStore.deleteMessage(msg.id); });
}

function onEnter(e: KeyboardEvent) {
  if (e.shiftKey) return;
  void sendMessage();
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
  // Registered after awaits: no active scope, so unsubscribe by hand on unmount.
  offRealtime = realtime.setHandlers({ onMessageDeleted });
});

let offRealtime: (() => void) | null = null;
onBeforeUnmount(() => {
  offRealtime?.();
  chatStore.clear();
});

async function quickRoll(formula: string, secret = false) {
  if (!campaignStore.currentCampaignId) return;
  if (!isMJ && !canRollDice()) {
    notify.warningNotify($t('game.chatPanel.diceOff'));
    return;
  }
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

/* ── Messages area ──────────────────────────────────────── */
.chat-messages {
  flex: 1 1 300px;
  min-height: 300px;
}

.chat-messages-inner {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.chat-empty {
  color: rgba(165, 180, 252, 0.30);
  font-size: 12px;
  font-family: 'Inter', sans-serif;
  text-align: center;
  padding: 24px 0;
}

/* ── Chat message bubble ────────────────────────────────── */
.chat-message {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 5px;
  padding: 6px 8px;
  border-radius: 8px;
  background: rgba(20, 17, 56, 0.50);
  border: 1px solid rgba(99, 102, 241, 0.10);
  transition: background 200ms ease;
  position: relative;

  &:hover {
    background: rgba(20, 17, 56, 0.75);
    .chat-delete-btn { opacity: 1; }
  }

  &--roll {
    border-color: rgba(129, 140, 248, 0.25);
    background: rgba(99, 102, 241, 0.08);
  }

  &--whisper {
    border-color: rgba(251, 191, 36, 0.25);
    background: rgba(251, 191, 36, 0.05);
    font-style: italic;
  }

  &--secret {
    border-color: rgba(167, 139, 250, 0.25);
    background: rgba(15, 10, 30, 0.60);
    opacity: 0.88;
  }
}

.chat-delete-btn {
  margin-left: auto;
}

/* ── Message meta ───────────────────────────────────────── */
.chat-author-block {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.chat-author {
  font-weight: 600;
  font-size: 12px;
  color: #818CF8;
  font-family: 'Inter', sans-serif;
}

.chat-pseudo {
  font-size: 10px;
  color: rgba(165, 180, 252, 0.40);
  font-family: 'Inter', sans-serif;
}

.chat-whisper-badge {
  font-size: 10px;
  color: #FBBF24;
  font-family: 'Inter', sans-serif;
  display: flex;
  align-items: center;
  gap: 2px;
}

.chat-combat-log {
  color: #FCA5A5;
  font-style: italic;
}

.chat-secret-badge {
  font-size: 10px;
  color: #A78BFA;
  font-family: 'Inter', sans-serif;
  display: flex;
  align-items: center;
  gap: 2px;
}

.chat-time {
  font-size: 10px;
  color: rgba(165, 180, 252, 0.28);
  font-family: 'Inter', sans-serif;
}

.chat-content {
  width: 100%;
  font-size: 13px;
  color: #EEF2FF;
  line-height: 1.5;
  font-family: 'Inter', sans-serif;
  word-break: break-word;
}

/* ── Divider ────────────────────────────────────────────── */
.chat-divider {
  height: 1px;
  background: rgba(99, 102, 241, 0.10);
  flex-shrink: 0;
}

/* ── Filter bar ─────────────────────────────────────────── */
.chat-filter-bar {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 5px 10px;
  background: transparent;
}

.filter-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 10px;
  border-radius: 6px;
  border: 1px solid rgba(99, 102, 241, 0.15);
  background: transparent;
  color: rgba(165, 180, 252, 0.45);
  font-size: 11px;
  font-weight: 500;
  font-family: 'Inter', sans-serif;
  cursor: pointer;
  transition: all 150ms;

  &:hover {
    border-color: rgba(99, 102, 241, 0.35);
    color: #A5B4FC;
    background: rgba(99, 102, 241, 0.06);
  }

  &--active {
    background: rgba(99, 102, 241, 0.18);
    border-color: rgba(99, 102, 241, 0.45);
    color: #818CF8;
  }
}

/* ── Whisper row ────────────────────────────────────────── */
.chat-whisper-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  background: transparent;
}

.whisper-select {
  font-size: 12px;

  :deep(.q-field__native) {
    color: #EEF2FF;
    font-size: 12px;
    font-family: 'Inter', sans-serif;
    padding: 0;
    min-height: unset;
  }
}

.whisper-target-label {
  font-size: 12px;
  color: #FBBF24;
  font-family: 'Inter', sans-serif;
}

.whisper-public-label {
  font-size: 12px;
  color: rgba(165, 180, 252, 0.40);
  font-family: 'Inter', sans-serif;
}

/* ── Input row ──────────────────────────────────────────── */
.chat-input-row {
  display: flex;
  align-items: flex-end;
  gap: 4px;
  padding: 6px 8px;
}

.chat-input {
  background: rgba(15, 14, 26, 0.50);
  border-radius: 8px;
  padding: 2px 10px;
  border: 1px solid rgba(99, 102, 241, 0.14);
  transition: border-color 200ms ease;

  &:focus-within {
    border-color: rgba(99, 102, 241, 0.45);
  }

  :deep(.q-field__native) {
    color: #EEF2FF;
    font-size: 13px;
    font-family: 'Inter', sans-serif;
  }

  :deep(textarea) {
    color: #EEF2FF;
    font-size: 13px;
    font-family: 'Inter', sans-serif;
  }
}

.chat-send-btn {
  cursor: pointer;
  transition: opacity 200ms ease, transform 200ms ease;

  &:not(:disabled):hover {
    opacity: 0.85;
    transform: scale(1.1);
  }

  &:disabled { opacity: 0.30; }
}

/* ── Dice rolls ─────────────────────────────────────────── */
.dice-roll {
  width: 100%;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 2px;
}

.dice-formula {
  font-size: 11px;
  color: rgba(165, 180, 252, 0.50);
  font-family: 'Inter', sans-serif;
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
  border-radius: 5px;
  background: rgba(129, 140, 248, 0.20);
  border: 1px solid rgba(129, 140, 248, 0.40);
  color: #C4B5FD;
  font-size: 12px;
  font-weight: 600;
  font-family: 'Inter', sans-serif;

  &--crit {
    background: rgba(251, 191, 36, 0.25);
    border-color: rgba(251, 191, 36, 0.60);
    color: #FDE68A;
  }

  &--fail {
    background: rgba(239, 68, 68, 0.20);
    border-color: rgba(239, 68, 68, 0.50);
    color: #FCA5A5;
  }

  &--success {
    background: rgba(245, 158, 11, 0.22);
    border-color: rgba(245, 158, 11, 0.55);
    color: #FCD34D;
  }

}

.dice-successes {
  font-size: 12px;
  font-weight: 600;
  color: #FCD34D;
  display: flex;
  align-items: center;
  gap: 4px;
  margin-left: auto;
  flex-wrap: wrap;
}

.resist-deduction {
  color: #90caf9;
  font-weight: 500;
}

.dice-label-tag {
  display: inline-block;
  margin-left: 4px;
  padding: 0 5px;
  border-radius: 4px;
  background: rgba(99, 102, 241, 0.15);
  color: #A5B4FC;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.04em;
  vertical-align: middle;
}

.dice-total {
  font-size: 18px;
  font-weight: 700;
  color: #A78BFA;
  font-family: 'Inter', sans-serif;
  margin-left: auto;

  &--crit { color: #FBBF24; text-shadow: 0 0 8px rgba(251, 191, 36, 0.50); }
  &--fail { color: #F87171; }
}

.dice-roll--masked {
  opacity: 0.75;
}

.dice-masked {
  font-size: 11px;
  color: #6b7280;
  font-style: italic;
  display: flex;
  align-items: center;
  gap: 4px;
  margin-left: auto;
}
</style>
