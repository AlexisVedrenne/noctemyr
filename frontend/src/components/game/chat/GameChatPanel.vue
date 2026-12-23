<template>
  <div class="sg-chat chat-panel">
    <!-- Filters -->
    <div class="chat-filters" role="group" :aria-label="t('game.chatPanel.filterLabel')">
      <button
        v-for="f in FILTERS"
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
          <!-- Combat line (initiative, damage, heal) -->
          <div v-if="item.msg.messageType === 4 || item.msg.messageType === 5" class="chat-sys" :class="{ 'chat-sys--gm': item.msg.messageType === 5 }">
            <q-icon name="mdi-sword-cross" size="14px" class="chat-sys-icon" />
            <span class="chat-sys-text">{{ item.msg.content }}</span>
            <span v-if="item.msg.messageType === 5" class="chat-tag chat-tag--secret">{{ t('game.chatPanel.gmOnly') }}</span>
            <time class="chat-time">{{ formatTime(item.msg.createdAt) }}</time>
            <button v-if="isMJ" type="button" class="chat-del" :aria-label="t('game.chatPanel.deleteBtn')" @click="confirmDelete(item.msg)">
              <q-icon name="mdi-delete-outline" size="15px" />
            </button>
          </div>

          <!-- Roll card (roll, secret roll, masked notice of another's secret roll) -->
          <article
            v-else-if="item.msg.messageType >= 1 && item.msg.messageType <= 3"
            class="chat-roll"
            :class="{
              'chat-roll--crit': isCrit(item.msg),
              'chat-roll--fail': isFumble(item.msg),
              'chat-roll--secret': item.msg.messageType !== 1,
            }"
            :aria-label="rollAria(item.msg)"
          >
            <div class="chat-roll-head">
              <span class="chat-who" :style="whoStyle(item.msg)">{{ whoName(item.msg) }}</span>
              <span class="chat-roll-what">· {{ rollLabel(item.msg.diceLabel) ? `${rollLabel(item.msg.diceLabel)} ` : '' }}({{ item.msg.diceFormula }})</span>
              <span v-if="item.msg.messageType !== 1" class="chat-tag chat-tag--secret"><q-icon name="mdi-eye-off-outline" size="11px" />{{ t('game.chat.toast.secret') }}</span>
              <time class="chat-time">{{ formatTime(item.msg.createdAt) }}</time>
              <button v-if="isMJ" type="button" class="chat-del" :aria-label="t('game.chatPanel.deleteBtn')" @click="confirmDelete(item.msg)">
                <q-icon name="mdi-delete-outline" size="15px" />
              </button>
            </div>
            <template v-if="item.msg.messageType === 3">
              <span class="chat-roll-res chat-roll-res--masked" aria-hidden="true">?</span>
              <span class="chat-roll-det">{{ t('game.chat.toast.maskedResult') }}</span>
            </template>
            <template v-else>
              <span class="chat-roll-res">
                {{ rollResult(item.msg) }}<small v-if="isPoolRoll(item.msg.diceFormula)">{{ t('game.chat.toast.successes') }}</small>
              </span>
              <span class="chat-roll-det">
                <span v-for="(d, i) in parseDice(item.msg.diceDetails)" :key="i" class="chat-die" :class="dieClass(item.msg, d, i)">{{ d }}</span>
                <template v-if="isPoolRoll(item.msg.diceFormula)">
                  · {{ parseDice(item.msg.diceDetails).length }} {{ t('game.chatPanel.dice') }}<template v-if="rollResistance(item.msg.diceLabel)"> − {{ rollResistance(item.msg.diceLabel) }} {{ t('game.chatPanel.resistance') }}</template>
                </template>
                <template v-else-if="rollModifier(item.msg)">{{ rollModifier(item.msg) > 0 ? '+' : '−' }} {{ Math.abs(rollModifier(item.msg)) }}</template>
                <b v-if="rollUnder(item.msg) !== null" :class="rollUnder(item.msg) ? 'chat-crit' : 'chat-fumble'">
                  · {{ t(rollUnder(item.msg) ? 'game.chatPanel.underSuccess' : 'game.chatPanel.underFailure', { target: rollTarget(item.msg.diceLabel) }) }}
                </b>
                <b v-else-if="isCrit(item.msg)" class="chat-crit">· {{ t('game.chatPanel.crit') }}</b>
                <b v-else-if="isFumble(item.msg)" class="chat-fumble">· {{ t('game.chatPanel.fumble') }}</b>
              </span>
            </template>
          </article>

          <!-- Text message -->
          <div v-else class="chat-msg" :class="{ 'chat-msg--cont': item.cont, 'chat-msg--whisper': !!item.msg.targetUserId }">
            <div v-if="!item.cont" class="chat-msg-head">
              <span class="chat-who" :style="whoStyle(item.msg)">{{ whoName(item.msg) }}</span>
              <span v-if="item.msg.author?.name" class="chat-pseudo">{{ item.msg.senderPseudo }}</span>
              <time class="chat-time">{{ formatTime(item.msg.createdAt) }}</time>
              <span v-if="item.msg.targetUserId" class="chat-to">
                <q-icon name="mdi-lock-outline" size="11px" />
                {{ item.msg.targetUserId === currentUserId ? t('game.chatPanel.whisperToYou') : t('game.chatPanel.whisperTo', { name: playerName(item.msg.targetUserId) }) }}
              </span>
            </div>
            <div class="chat-msg-body">
              <div class="chat-text" v-html="renderChatMarkdown(item.msg.content)" />
              <button v-if="isMJ" type="button" class="chat-del" :aria-label="t('game.chatPanel.deleteBtn')" @click="confirmDelete(item.msg)">
                <q-icon name="mdi-delete-outline" size="15px" />
              </button>
            </div>
          </div>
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

    <!-- Composer -->
    <div class="chat-composer">
      <div class="chat-composer-row">
        <!-- Recipient -->
        <button type="button" class="chat-sel" :class="{ 'chat-sel--whisper': !!whisperTarget }" :aria-label="t('game.chatPanel.whisperLabel')">
          <q-icon :name="whisperTarget ? 'mdi-lock-outline' : 'mdi-earth'" size="14px" />
          <span class="chat-sel-text">{{ whisperTarget ? t('game.chatPanel.whisperTo', { name: whisperTarget.pseudo }) : t('game.chatPanel.toAll') }}</span>
          <q-icon name="mdi-chevron-down" size="14px" />
          <q-menu class="sg-pop" anchor="top left" self="bottom left" :offset="[0, 6]" transition-show="jump-up" transition-hide="jump-down" :transition-duration="150">
            <q-list dense style="min-width: 200px">
              <q-item v-close-popup clickable :class="{ 'sg-current': !whisperTarget }" @click="whisperTarget = null">
                <q-item-section avatar><q-icon name="mdi-earth" size="16px" /></q-item-section>
                <q-item-section>{{ t('game.chatPanel.toAll') }}</q-item-section>
              </q-item>
              <q-item-label v-if="players.length" header>{{ t('game.chatPanel.whisperPlaceholder') }}</q-item-label>
              <q-item
                v-for="p in players"
                :key="p.id"
                v-close-popup
                clickable
                :class="{ 'sg-current': whisperTarget?.id === p.id }"
                @click="whisperTarget = p"
              >
                <q-item-section avatar><span class="chat-dot" :style="{ background: p.color || '#AEB9D3' }" /></q-item-section>
                <q-item-section>{{ p.pseudo }}</q-item-section>
              </q-item>
            </q-list>
          </q-menu>
        </button>

        <!-- Speaker -->
        <button type="button" class="chat-sel chat-sel--grow" :aria-label="t('game.chatPanel.speakAsLabel')">
          <q-icon name="mdi-account-voice" size="14px" />
          <span class="chat-sel-text">{{ t('game.chatPanel.speakAs', { name: speakerName }) }}</span>
          <q-icon name="mdi-chevron-down" size="14px" />
          <q-menu
            class="sg-pop"
            anchor="top left"
            self="bottom left"
            :offset="[0, 6]"
            max-height="50vh"
            transition-show="jump-up"
            transition-hide="jump-down"
            :transition-duration="150"
            @hide="speakSearch = ''"
          >
            <div v-if="speakChoices.length > 8" class="chat-search">
              <input v-model="speakSearch" type="search" :placeholder="t('game.chatPanel.speakSearch')" :aria-label="t('game.chatPanel.speakSearch')" />
            </div>
            <q-list dense style="min-width: 240px">
              <q-item v-close-popup clickable :class="{ 'sg-current': !speakAs }" @click="speakAs = null">
                <q-item-section avatar><q-icon name="mdi-account" size="16px" /></q-item-section>
                <q-item-section>{{ t('game.chatPanel.myself', { name: myPseudo }) }}</q-item-section>
              </q-item>
              <template v-for="g in speakGroups" :key="g.label">
                <q-item-label header>{{ t(g.label) }}</q-item-label>
                <q-item
                  v-for="c in g.items"
                  :key="c.id"
                  v-close-popup
                  clickable
                  :class="{ 'sg-current': speakAs === c.id }"
                  @click="speakAs = c.id"
                >
                  <q-item-section avatar><span class="chat-dot" :style="{ background: colorOfUser(c.owner?.id) ?? '#FCA5A5' }" /></q-item-section>
                  <q-item-section><span class="sg-name">{{ c.name }}</span></q-item-section>
                </q-item>
              </template>
            </q-list>
          </q-menu>
        </button>
      </div>

      <div class="chat-composer-row chat-composer-row--input">
        <q-input
          v-model="message"
          dense
          dark
          borderless
          autogrow
          type="textarea"
          class="chat-input"
          :aria-label="t('game.chatPanel.inputLabel')"
          :placeholder="whisperTarget ? t('game.chatPanel.whisperInputPlaceholder', { name: whisperTarget.pseudo }) : t('game.chatPanel.inputPlaceholder')"
          :input-style="{ maxHeight: '96px' }"
          @keydown.enter="onEnter"
        />
        <button type="button" class="chat-act" :aria-label="t('game.chatPanel.diceBtn')">
          <q-icon name="mdi-dice-multiple-outline" size="18px" />
          <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 8]">{{ t('game.chatPanel.diceBtn') }}</q-tooltip>
          <q-menu ref="diceMenu" class="sg-pop" anchor="top right" self="bottom right" :offset="[0, 8]" transition-show="jump-up" transition-hide="jump-down" :transition-duration="150">
            <GameDiceTray :diceOff="diceOff" @roll="quickRoll" />
          </q-menu>
        </button>
        <button type="button" class="chat-act chat-act--send" :class="{ 'chat-act--whisper': !!whisperTarget }" :disabled="!canSend" :aria-label="t('game.chatPanel.sendBtn')" @click="sendMessage">
          <q-icon name="mdi-send" size="18px" />
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, nextTick, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQuasar, type QMenu } from 'quasar';
import { ChatStore } from 'src/stores/chat';
import { CampaignStore } from 'src/stores/campaign';
import { TokenStore } from 'src/stores/token';
import { CharacterStore } from 'src/stores/character';
import { realtime } from 'src/boot/realtime';
import { useCampaignPermissions } from 'src/composables/game/useCampaignPermissions';
import { useReducedMotion } from 'src/composables/ui/useReducedMotion';
import session from 'src/plugin/localStorage';
import notify from 'src/plugin/notify';
import { renderChatMarkdown } from 'src/utils/chatMarkdown';
import {
  parseDice, isPoolRoll, isCrit, isFumble, rollLabel, rollResistance, rollModifier, rollResult, rollTarget, rollUnder, keepRule, keptIndexes, keptD20,
} from 'src/utils/chatRoll';
import type { ChatMessageDto } from 'src/interfaces/api/world/chatMessageDto';
import ConfirmDeleteDialog from 'src/components/form/ConfirmDeleteDialog.vue';
import GameDiceTray from 'src/components/game/dice/GameDiceTray.vue';
// Its tokens, also when the mobile game page shows it (that page does not load the game's styles).
import 'src/css/seuil-game.css';

/**
 * Chat of the game (sidebar tab): messages, rolls as cards, whispers, secret rolls,
 * combat lines; filters; recipient and speaker; dice tray.
 */
const props = defineProps<{ isMJ?: boolean }>();
const isMJ = computed(() => !!props.isMJ);

const { t, locale } = useI18n();
const $q = useQuasar();
const chatStore = ChatStore();
const campaignStore = CampaignStore();
const tokenStore = TokenStore();
const characterStore = CharacterStore();
const { canRollDice } = useCampaignPermissions();
const { reduced } = useReducedMotion();

interface Member { id: string; pseudo: string; color?: string | null }

const currentUserId = computed(() => session.getUser()?.id ?? null);
const myPseudo = computed(() => session.getUser()?.pseudo ?? '');
const diceOff = computed(() => !isMJ.value && !canRollDice());

// ── Filters ─────────────────────────────────────────────────────────
type Filter = 'all' | 'rolls' | 'messages' | 'secrets';
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'game.chatPanel.filterAll' },
  { value: 'rolls', label: 'game.chatPanel.filterRolls' },
  { value: 'messages', label: 'game.chatPanel.filterMessages' },
  { value: 'secrets', label: 'game.chatPanel.filterSecrets' },
];
const rollFilter = ref<Filter>('all');
function setFilter(f: Filter) {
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

// ── Display helpers ─────────────────────────────────────────────────
const members = computed(() => (campaignStore.currentPlayers as unknown as Member[]) ?? []);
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
function dieClass(m: ChatMessageDto, d: number, i: number) {
  if (isPoolRoll(m.diceFormula)) return { 'chat-die--ok': d >= 5 };
  if (rollUnder(m) !== null) return { 'chat-die--ok': rollUnder(m) === true, 'chat-die--fail': rollUnder(m) === false };
  // Advantage / Disadvantage: the die left aside is struck through.
  if (keepRule(m.diceFormula) && !keptIndexes(m).has(i)) return { 'chat-die--dropped': true };
  if (keptD20(m) === null) return {};
  return { 'chat-die--crit': d === 20, 'chat-die--fail': d === 1 };
}
function rollAria(m: ChatMessageDto): string {
  const what = rollLabel(m.diceLabel) || m.diceFormula || '';
  if (m.messageType === 3) return `${whoName(m)}, ${what} : ${t('game.chat.toast.maskedResult')}`;
  const under = rollUnder(m);
  const outcome = under === null ? '' : `, ${t(under ? 'game.chatPanel.underSuccess' : 'game.chatPanel.underFailure', { target: rollTarget(m.diceLabel) })}`;
  return `${whoName(m)}, ${what} : ${rollResult(m) ?? ''}${outcome}`;
}
function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(locale.value, { hour: '2-digit', minute: '2-digit' });
}

// ── Scrolling: follow the end, unless reading older messages ────────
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

// ── Recipient and speaker ───────────────────────────────────────────
const whisperTarget = ref<Member | null>(null);

// Speaker: a character (id) or oneself (null). Players: their own characters; GM: any.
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

// ── Sending ─────────────────────────────────────────────────────────
const message = ref('');
const sending = ref(false);
const canSend = computed(() => message.value.trim().length > 0 && !sending.value);
const isDiceCommand = (content: string) => /^\/s?r(\s|$)/i.test(content);

/** Sends; the text stays in the field until the server accepted it (refused formula, failure). */
async function sendMessage() {
  const campaignId = campaignStore.currentCampaignId;
  if (!canSend.value || !campaignId) return;
  const content = message.value.trim();
  if (isDiceCommand(content) && diceOff.value) {
    notify.warningNotify(t('game.chatPanel.diceOff'));
    return;
  }
  sending.value = true;
  try {
    const sent = await chatStore.sendMessage(content, campaignId, speakAs.value, whisperTarget.value?.id ?? null);
    if (sent && message.value.trim() === content) message.value = '';
  } finally {
    sending.value = false;
  }
}
function onEnter(e: KeyboardEvent) {
  if (e.shiftKey || e.isComposing) return;
  e.preventDefault();
  void sendMessage();
}

/** Dice tray: rolls in the chat, as the chosen speaker, to everyone (secret = GM + roller). */
const diceMenu = ref<QMenu | null>(null);
async function quickRoll(formula: string, secret: boolean) {
  const campaignId = campaignStore.currentCampaignId;
  if (!campaignId) return;
  diceMenu.value?.hide();
  if (diceOff.value) {
    notify.warningNotify(t('game.chatPanel.diceOff'));
    return;
  }
  await chatStore.sendMessage(`${secret ? '/sr' : '/r'} ${formula}`, campaignId, speakAs.value, null);
}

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

.chat-who { font-weight: 500; color: var(--info); }
.chat-pseudo { font-size: 0.625rem; color: var(--ink-muted); }
.chat-time { font-size: 0.625rem; color: var(--ink-muted); font-variant-numeric: tabular-nums; }
.chat-tag { display: inline-flex; align-items: center; gap: 3px; padding: 0 5px; border-radius: 3px; font-size: 0.625rem; letter-spacing: 0.06em; text-transform: uppercase; }
.chat-tag--secret { color: #C4B5FD; background: rgba(167, 139, 250, 0.14); }

/* Delete (GM): shown on hover or keyboard focus */
.chat-del {
  margin-left: auto;
  width: 24px;
  height: 24px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border: 0;
  border-radius: 4px;
  background: none;
  color: var(--ink-muted);
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.12s, color 0.12s, background 0.12s;
}
.chat-del:hover { color: var(--danger); background: rgba(248, 113, 113, 0.12); }
.chat-del:focus-visible { opacity: 1; outline: none; box-shadow: var(--sg-focus); }
.chat-msg:hover .chat-del,
.chat-roll:hover .chat-del,
.chat-sys:hover .chat-del { opacity: 1; }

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

/* Roll cards */
.chat-roll {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 4px 12px;
  align-items: center;
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: rgba(253, 200, 0, 0.05);
}
.chat-roll-head { grid-column: 1 / -1; display: flex; align-items: baseline; flex-wrap: wrap; gap: 6px; min-width: 0; }
.chat-roll-what { color: var(--ink-muted); font-size: 0.75rem; min-width: 0; }
.chat-roll-res {
  grid-column: 2;
  grid-row: 2;
  font: 400 2rem/1 var(--font-display);
  color: var(--gold);
  text-align: right;
}
.chat-roll-res small { margin-left: 4px; font: 400 0.6875rem var(--font-mono); color: var(--ink-muted); }
.chat-roll-res--masked { color: var(--ink-muted); }
.chat-roll-det { grid-column: 1; grid-row: 2; display: flex; align-items: center; flex-wrap: wrap; gap: 4px; font-size: 0.6875rem; color: var(--ink-muted); }
.chat-die {
  min-width: 22px;
  height: 22px;
  padding: 0 4px;
  display: inline-grid;
  place-items: center;
  border: 1px solid var(--line-soft);
  border-radius: 4px;
  background: var(--night-0);
  color: var(--ink);
  font-variant-numeric: tabular-nums;
}
.chat-die--crit, .chat-die--ok { border-color: rgba(74, 222, 128, 0.5); color: var(--ok); }
.chat-die--fail { border-color: rgba(248, 113, 113, 0.5); color: var(--danger); }
.chat-die--dropped { opacity: 0.45; text-decoration: line-through; }
.chat-crit { font-weight: 500; color: var(--ok); }
.chat-fumble { font-weight: 500; color: var(--danger); }
.chat-roll--crit { border-color: rgba(74, 222, 128, 0.45); background: rgba(74, 222, 128, 0.06); }
.chat-roll--crit .chat-roll-res { color: var(--ok); }
.chat-roll--fail { border-color: rgba(248, 113, 113, 0.45); background: rgba(248, 113, 113, 0.06); }
.chat-roll--fail .chat-roll-res { color: var(--danger); }
.chat-roll--secret { border-style: dashed; border-color: rgba(167, 139, 250, 0.45); background: rgba(167, 139, 250, 0.06); }

/* Combat lines */
.chat-sys { display: flex; align-items: center; gap: 8px; padding: 4px 10px; border: 1px solid var(--line-soft); border-radius: 99px; color: var(--ink-muted); font-size: 0.6875rem; }
.chat-sys-icon { color: #FCA5A5; flex-shrink: 0; }
.chat-sys-text { flex: 1; min-width: 0; }
.chat-sys--gm { border-style: dashed; }
.chat-sys .chat-del { margin-left: 0; width: 20px; height: 20px; }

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

/* Composer */
.chat-composer { flex-shrink: 0; display: flex; flex-direction: column; gap: 8px; padding: 10px 12px 12px; border-top: 1px solid var(--line-soft); }
.chat-composer-row { display: flex; align-items: center; gap: 6px; min-width: 0; }
.chat-composer-row--input { align-items: flex-end; }
.chat-sel {
  height: 28px;
  min-width: 0;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 8px;
  border: 1px solid var(--line-soft);
  border-radius: 4px;
  background: none;
  color: var(--ink-muted);
  font: inherit;
  font-size: 0.6875rem;
  cursor: pointer;
  transition: border-color 0.12s, color 0.12s;
}
.chat-sel:hover { color: var(--ink); border-color: rgba(253, 200, 0, 0.35); }
.chat-sel:focus-visible { outline: none; box-shadow: var(--sg-focus); }
.chat-sel--grow { flex: 1; }
.chat-sel--whisper { color: var(--info); border-color: rgba(147, 184, 245, 0.45); }
.chat-sel-text { min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.chat-dot { width: 10px; height: 10px; border-radius: 50%; }
.chat-search { padding: 8px 8px 4px; }
.chat-search input {
  width: 100%;
  height: 30px;
  padding: 0 8px;
  border: 1px solid var(--line-soft);
  border-radius: 4px;
  background: var(--night-0);
  color: var(--ink);
  font: inherit;
}
.chat-search input:focus { outline: none; border-color: var(--gold); }

.chat-input {
  flex: 1;
  min-width: 0;
  padding: 0 10px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 4px;
  background: rgba(4, 8, 15, 0.6);
  transition: border-color 0.12s;
}
.chat-input:focus-within { border-color: var(--gold); }
.chat-input :deep(.q-field__control) { min-height: 38px; }
.chat-input :deep(textarea) { padding: 9px 0; color: var(--ink); font: inherit; font-size: 0.8125rem; line-height: 1.45; resize: none; }
.chat-input :deep(textarea::placeholder) { color: var(--ink-muted); opacity: 1; }
.chat-act {
  width: 38px;
  height: 38px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border: 1px solid var(--line-soft);
  border-radius: 4px;
  background: var(--night-0);
  color: var(--ink-muted);
  cursor: pointer;
  transition: border-color 0.12s, color 0.12s, transform 80ms var(--sg-ease);
}
.chat-act:hover:not(:disabled) { color: var(--gold); border-color: var(--line); }
.chat-act:active:not(:disabled) { transform: scale(0.94); }
.chat-act:disabled { opacity: 0.4; cursor: default; }
.chat-act:focus-visible { outline: none; box-shadow: var(--sg-focus); }
.chat-act--send { color: var(--gold); border-color: var(--line); }
.chat-act--whisper { color: var(--info); border-color: rgba(147, 184, 245, 0.45); }
</style>
