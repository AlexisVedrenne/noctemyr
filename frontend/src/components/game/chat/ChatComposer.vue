<template>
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
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { QMenu } from 'quasar';
import { ChatStore } from 'src/stores/chat';
import { CampaignStore } from 'src/stores/campaign';
import { useCampaignPermissions } from 'src/composables/game/useCampaignPermissions';
import notify from 'src/plugin/notify';
import GameDiceTray from 'src/components/game/dice/GameDiceTray.vue';
import { useChatMembers, type ChatMember } from './useChatMembers';
import { useChatSpeaker } from './useChatSpeaker';

/** Bottom of the chat: recipient, speaker, text, dice tray. */
const props = defineProps<{ isMJ: boolean }>();
const isMJ = computed(() => props.isMJ);

const { t } = useI18n();
const chatStore = ChatStore();
const campaignStore = CampaignStore();
const { canRollDice } = useCampaignPermissions();
const { players, colorOfUser } = useChatMembers();
const { myPseudo, speakAs, speakSearch, speakChoices, speakGroups, speakerName } = useChatSpeaker(isMJ);

const diceOff = computed(() => !isMJ.value && !canRollDice());
const whisperTarget = ref<ChatMember | null>(null);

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
</script>

<style scoped>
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
