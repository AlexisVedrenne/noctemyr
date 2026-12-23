<template>
  <Teleport to="body">
    <!-- sg-pop: the game's tokens (the toasts are attached to <body>) -->
    <TransitionGroup name="ct-slide" tag="div" class="chat-toasts-container sg-pop" :class="{ 'chat-toasts-container--beside': panelOpen, 'chat-toasts-container--low': combat || panelOpen }" aria-live="polite">
      <div
        v-for="toast in toasts"
        :key="toast.id"
        class="chat-toast"
        :class="{
          'chat-toast--secret': toast.messageType === 2 || toast.messageType === 3,
          'chat-toast--whisper': !!toast.targetUserId,
        }"
        role="button"
        tabindex="0"
        :aria-label="t('game.chatPanel.openChat')"
        @click="emit('open')"
        @keydown.enter="emit('open')"
      >
        <span class="ct-avatar" :style="{ '--c': toast.color ?? '#AEB9D3' }" aria-hidden="true">{{ toast.sender.charAt(0).toUpperCase() }}</span>
        <div class="ct-body">
          <div class="ct-head">
            <b class="ct-who" :style="{ color: toast.color ?? undefined }">{{ toast.sender }}</b>
            <span v-if="toast.targetUserId" class="ct-tag ct-tag--whisper">
              <q-icon name="mdi-lock-outline" size="10px" />{{ t('game.chat.toast.whisper') }}
            </span>
            <span v-else-if="toast.messageType === 2 || toast.messageType === 3" class="ct-tag ct-tag--secret">
              <q-icon name="mdi-eye-off-outline" size="10px" />{{ t('game.chat.toast.secret') }}
            </span>
          </div>

          <!-- Roll: what, then the result -->
          <div v-if="toast.messageType >= 1 && toast.messageType <= 3" class="ct-roll">
            <span class="ct-what">{{ rollLabel(toast.diceLabel) ? `${rollLabel(toast.diceLabel)} ` : '' }}({{ toast.diceFormula }})</span>
            <span v-if="toast.messageType === 3" class="ct-masked">{{ t('game.chat.toast.maskedResult') }}</span>
            <span v-else class="ct-res" :class="{ 'ct-res--crit': isCrit(toast) || rollUnder(toast) === true, 'ct-res--fail': isFumble(toast) || rollUnder(toast) === false }">
              {{ rollResult(toast) }}<small v-if="isPoolRoll(toast.diceFormula)"> {{ t('game.chat.toast.successes') }}</small>
              <small v-if="rollUnder(toast) !== null"> {{ t(rollUnder(toast) ? 'game.chatPanel.underSuccess' : 'game.chatPanel.underFailure', { target: rollTarget(toast.diceLabel) }) }}</small>
            </span>
          </div>
          <div v-else class="ct-text" v-html="renderChatMarkdown(truncate(toast.content))" />
        </div>
        <button type="button" class="ct-dismiss" :aria-label="t('common.close')" @click.stop="emit('dismiss', toast.id)">
          <q-icon name="mdi-close" size="14px" />
        </button>
        <span class="ct-progress" aria-hidden="true" />
      </div>
    </TransitionGroup>
  </Teleport>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { renderChatMarkdown } from 'src/utils/chatMarkdown';
import { isCrit, isFumble, isPoolRoll, rollLabel, rollResult, rollTarget, rollUnder } from 'src/utils/chatRoll';
import type { ChatToast } from 'src/composables/game/useChatToasts';

/** New chat messages while the chat is closed (top right of the map); a click opens the chat. */
/**
 * `panelOpen`: a side panel is open, the toasts move to its left (they would cover its head).
 * `combat` or `panelOpen`: the top of the map holds the turn order and the banners, the toasts
 * stack up from above the bottom row instead.
 */
defineProps<{ toasts: ChatToast[]; panelOpen?: boolean; combat?: boolean }>();
const emit = defineEmits<{ open: []; dismiss: [id: string] }>();
const { t } = useI18n();

function truncate(text: string): string {
  return text.length > 90 ? text.slice(0, 87) + '…' : text;
}
</script>

<style>
.chat-toasts-container {
  position: fixed;
  /* top right, under the bar and left of the sidebar rail: the bottom row is the HUD's */
  top: 64px;
  right: 70px;
  z-index: 99999;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
  pointer-events: none;
}
/* Rail (46) + gaps + panel: same offset as the HUD's centre column (seuil-game.css) */
.chat-toasts-container--beside { right: calc(70px + 8px + var(--sg-panel, 372px)); }
/* Above the bottom row of the HUD (token bar, zoom column), newest at the bottom */
.chat-toasts-container--low { top: auto; bottom: 140px; }

.chat-toast {
  pointer-events: auto;
  position: relative;
  width: 320px;
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 8px 12px 12px;
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--sg-surface);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55);
  color: var(--ink);
  font-family: var(--font-mono);
  font-size: 0.75rem;
  cursor: pointer;
  transition: border-color 0.12s;
}
.chat-toast:hover { border-color: rgba(253, 200, 0, 0.5); }
.chat-toast:focus-visible { outline: none; box-shadow: var(--sg-focus); }
.chat-toast--whisper { border-color: rgba(147, 184, 245, 0.45); }
.chat-toast--secret { border-style: dashed; border-color: rgba(167, 139, 250, 0.5); }

.ct-avatar {
  width: 32px;
  height: 32px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border: 2px solid var(--c);
  border-radius: 50%;
  background: var(--night-0);
  color: var(--c);
  font-weight: 500;
  font-size: 0.8125rem;
}
.ct-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.ct-head { display: flex; align-items: center; gap: 6px; min-width: 0; }
.ct-who { font-weight: 500; color: var(--info); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ct-tag { display: inline-flex; align-items: center; gap: 3px; padding: 0 5px; border-radius: 3px; font-size: 0.625rem; letter-spacing: 0.06em; text-transform: uppercase; }
.ct-tag--whisper { color: var(--info); background: rgba(147, 184, 245, 0.12); }
.ct-tag--secret { color: #C4B5FD; background: rgba(167, 139, 250, 0.14); }
.ct-roll { display: flex; align-items: baseline; gap: 8px; min-width: 0; }
.ct-what { flex: 1; min-width: 0; color: var(--ink-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ct-res { font: 400 1.5rem/1 var(--font-display); color: var(--gold); }
.ct-res small { font: 400 0.625rem var(--font-mono); color: var(--ink-muted); }
.ct-res--crit { color: var(--ok); }
.ct-res--fail { color: var(--danger); }
.ct-masked { color: var(--ink-muted); font-style: italic; }
.ct-text { color: var(--ink); line-height: 1.45; word-break: break-word; }
.ct-text p { margin: 0; }
.ct-dismiss {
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
}
.ct-dismiss:hover { color: var(--ink); background: var(--night-2); }
.ct-dismiss:focus-visible { outline: none; box-shadow: var(--sg-focus); }
/* time left before the notification goes (6 s, useChatToasts) */
.ct-progress {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 2px;
  background: var(--gold);
  opacity: 0.6;
  transform-origin: left;
  animation: ct-shrink 6s linear forwards;
}
@keyframes ct-shrink { from { transform: scaleX(1); } to { transform: scaleX(0); } }

.ct-slide-enter-active { transition: opacity var(--sg-in) var(--sg-ease), transform var(--sg-in) var(--sg-ease); }
.ct-slide-leave-active { transition: opacity var(--sg-out) var(--sg-ease-exit), transform var(--sg-out) var(--sg-ease-exit); }
.ct-slide-enter-from,
.ct-slide-leave-to { opacity: 0; transform: translateX(24px); }
.ct-slide-move { transition: transform var(--sg-in) var(--sg-ease); }
</style>
