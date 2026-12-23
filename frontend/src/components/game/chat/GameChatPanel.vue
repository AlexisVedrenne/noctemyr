<template>
  <div class="sg-chat chat-panel">
    <!-- Filters -->
    <div class="chat-filters" role="group" :aria-label="t('game.chatPanel.filterLabel')">
      <button
        v-for="f in CHAT_FILTERS"
        :key="f.value"
        type="button"
        class="chat-filter"
        :aria-pressed="rollFilter === f.value"
        @click="setFilter(f.value)"
      >{{ t(f.label) }}</button>
    </div>

    <!-- Messages -->
    <div class="chat-scroll">
      <div ref="listRef" class="chat-msgs" role="log" aria-live="polite" :aria-label="t('game.toolbar.chat')" @scroll="onScroll">
        <div v-if="chatStore.loading" class="chat-state"><q-spinner color="primary" size="22px" /></div>
        <p v-else-if="items.length === 0" class="chat-state">{{ t('game.chatPanel.empty') }}</p>

        <template v-for="item in items" :key="item.msg.id">
          <ChatSystemLine v-if="item.msg.messageType === 4 || item.msg.messageType === 5" :message="item.msg" :isMJ="isMJ" @delete="confirmDelete(item.msg)" />
          <ChatRollCard v-else-if="item.msg.messageType >= 1 && item.msg.messageType <= 3" :message="item.msg" :isMJ="isMJ" @delete="confirmDelete(item.msg)" />
          <ChatTextMessage v-else :message="item.msg" :cont="item.cont" :isMJ="isMJ" @delete="confirmDelete(item.msg)" />
        </template>
      </div>

      <!-- Reading older messages: new ones wait here -->
      <Transition name="sg-pop-up">
        <button v-if="unread > 0" type="button" class="chat-new" @click="toBottom(true)">
          {{ t('game.chatPanel.newMessages', unread) }}
          <q-icon name="mdi-arrow-down" size="14px" />
        </button>
      </Transition>
    </div>

    <ChatComposer :isMJ="isMJ" />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQuasar } from 'quasar';
import { ChatStore } from 'src/stores/chat';
import { CampaignStore } from 'src/stores/campaign';
import { realtime } from 'src/boot/realtime';
import type { ChatMessageDto } from 'src/interfaces/api/world/chatMessageDto';
import ConfirmDeleteDialog from 'src/components/form/ConfirmDeleteDialog.vue';
import ChatComposer from './ChatComposer.vue';
import ChatRollCard from './ChatRollCard.vue';
import ChatSystemLine from './ChatSystemLine.vue';
import ChatTextMessage from './ChatTextMessage.vue';
import { CHAT_FILTERS, useChatFeed } from './useChatFeed';
import { useChatMembers } from './useChatMembers';
// Its tokens, also when the mobile game page shows it (that page does not load the game's styles).
import 'src/css/seuil-game.css';

/**
 * Chat of the game (sidebar tab): messages, rolls as cards, whispers, secret rolls,
 * combat lines; filters; recipient and speaker; dice tray.
 */
const props = defineProps<{ isMJ?: boolean }>();
const isMJ = computed(() => !!props.isMJ);

const { t } = useI18n();
const $q = useQuasar();
const chatStore = ChatStore();
const campaignStore = CampaignStore();
const { rollFilter, setFilter, items, listRef, unread, onScroll, toBottom } = useChatFeed();
const { whoName } = useChatMembers();

function confirmDelete(msg: ChatMessageDto) {
  $q.dialog({
    component: ConfirmDeleteDialog,
    componentProps: {
      title: t('game.chatPanel.deleteDialog.title'),
      message: t('game.chatPanel.deleteDialog.msg', { name: whoName(msg) }),
      confirmLabel: t('game.chatPanel.deleteDialog.confirmBtn'),
    },
  }).onOk(() => { void chatStore.deleteMessage(msg.id); });
}

// ── Life cycle ──────────────────────────────────────────────────────
function onMessageDeleted(_campaignId: string, messageId: string) {
  chatStore.removeMessage(messageId);
}
let offRealtime: (() => void) | null = null;
onMounted(async () => {
  const cid = campaignStore.currentCampaignId;
  if (cid) {
    await chatStore.fetchByCampaign(cid);
    await campaignStore.fetchAllPlayerInCampaign();
  }
  void nextTick(() => toBottom(false));
  // Registered after awaits: no active scope, so unsubscribe by hand on unmount.
  offRealtime = realtime.setHandlers({ onMessageDeleted });
});
onBeforeUnmount(() => {
  offRealtime?.();
  chatStore.clear();
});
</script>

<style scoped>
/* Inside the sidebar frame: the list scrolls, filters and composer stay. */
.sg-chat.chat-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  color: var(--ink);
}
/* Filters */
.chat-filters { display: flex; gap: 4px; padding: 10px 12px 6px; flex-shrink: 0; }
.chat-filter {
  height: 26px;
  padding: 0 9px;
  border: 1px solid var(--line-soft);
  border-radius: 4px;
  background: none;
  color: var(--ink-muted);
  font: inherit;
  font-size: 0.6875rem;
  cursor: pointer;
  transition: background 0.12s, color 0.12s, border-color 0.12s;
}
.chat-filter:hover { color: var(--ink); border-color: rgba(253, 200, 0, 0.35); }
.chat-filter[aria-pressed='true'] { background: var(--gold); border-color: var(--gold); color: #111827; }
.chat-filter:focus-visible { outline: none; box-shadow: var(--sg-focus); }
/* List */
.chat-scroll { position: relative; flex: 1; min-height: 0; display: flex; }
.chat-msgs {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 8px 12px 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.15) transparent;
}
.chat-state { margin: auto; padding: 24px 0; color: var(--ink-muted); font-size: 0.75rem; text-align: center; }
/* New messages while reading above */
.chat-new {
  position: absolute;
  left: 50%;
  bottom: 10px;
  translate: -50% 0;
  height: 30px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 12px;
  border: 0;
  border-radius: 99px;
  background: var(--gold);
  color: #111827;
  font: inherit;
  font-size: 0.75rem;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.5);
  cursor: pointer;
}
.chat-new:focus-visible { outline: none; box-shadow: var(--sg-focus); }
</style>
