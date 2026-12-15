<template>
  <!-- Floating chat panel -->
  <Transition name="chat-slide" :css="!embedded">
    <div v-if="open" class="floating-chat" :class="{ 'floating-chat--embedded': embedded }">
      <div class="floating-chat__header">
        <div v-if="!embedded" class="row items-center q-gutter-sm">
          <q-icon name="chat" size="16px" />
          <span class="text-subtitle2">{{ $t('game.chat.title') }}</span>
        </div>
        <div class="row items-center q-gutter-xs">
          <q-btn dense flat round icon="mdi-dice-d20" color="accent" :disable="diceOff" :aria-label="$t('game.chat.roll1d20')" @click="chatPanelRef?.quickRoll('1d20', false)">
            <q-tooltip>{{ diceOff ? $t('game.chatPanel.diceOff') : $t('game.chat.roll1d20') }}</q-tooltip>
          </q-btn>
          <q-btn dense flat round icon="mdi-dice-6" color="accent" :disable="diceOff" :aria-label="$t('game.chat.roll1d6')" @click="chatPanelRef?.quickRoll('1d6', false)">
            <q-tooltip>{{ diceOff ? $t('game.chatPanel.diceOff') : $t('game.chat.roll1d6') }}</q-tooltip>
          </q-btn>
          <q-btn dense flat round icon="mdi-eye-off" color="deep-purple-3" :disable="diceOff" :aria-label="$t('game.chat.secretRoll1d20')" @click="chatPanelRef?.quickRoll('1d20', true)">
            <q-tooltip>{{ diceOff ? $t('game.chatPanel.diceOff') : $t('game.chat.secretRoll1d20') }}</q-tooltip>
          </q-btn>
          <q-btn dense flat round icon="mdi-dice-multiple" color="primary" :disable="diceOff" :aria-label="$t('game.chat.customFormula')">
            <q-tooltip>{{ diceOff ? $t('game.chatPanel.diceOff') : $t('game.chat.customFormula') }}</q-tooltip>
            <q-menu anchor="bottom right" self="top right" :offset="[0, 4]" @hide="resetCustomDice">
              <div class="custom-dice-popup">
                <div class="cdp-bar" />
                <div class="cdp-header">
                  <div class="cdp-header-icon">
                    <q-icon name="mdi-dice-multiple" size="14px" />
                  </div>
                  <span class="cdp-title">{{ $t('game.chat.customFormula') }}</span>
                </div>
                <div class="cdp-body">
                  <div class="cdp-inputs-row">
                    <q-input
                      :model-value="customDice.count"
                      @update:model-value="(v) => (customDice.count = v as never)"
                      type="number" dense outlined dark color="primary"
                      :label="$t('game.chat.dicesLabel')" class="cdp-input" :min="1" :max="100"
                    />
                    <span class="cdp-sep">d</span>
                    <q-input
                      :model-value="customDice.sides"
                      @update:model-value="(v) => (customDice.sides = v as never)"
                      type="number" dense outlined dark color="primary"
                      :label="$t('game.chat.facesLabel')" class="cdp-input" :min="2" :max="1000"
                    />
                    <span class="cdp-sep">±</span>
                    <q-input
                      :model-value="customDice.modifier"
                      @update:model-value="(v) => (customDice.modifier = v as never)"
                      type="number" dense outlined dark color="primary"
                      :label="$t('game.chat.modLabel')" class="cdp-input"
                    />
                  </div>
                  <div class="cdp-formula">{{ customDiceFormula }}</div>
                  <div class="cdp-toggle-row">
                    <q-toggle
                      :model-value="customDice.secret"
                      @update:model-value="(v) => (customDice.secret = v as never)"
                      dense color="secondary" :label="$t('game.chat.secretToggle')"
                      class="cdp-toggle-label"
                    />
                  </div>
                  <button
                    class="cdp-roll-btn"
                    :class="{ 'cdp-roll-btn--secret': customDice.secret }"
                    :disabled="!customDiceValid"
                    @click="rollCustomDice(); $event.stopPropagation()"
                    v-close-popup
                  >
                    <q-icon :name="customDice.secret ? 'mdi-eye-off' : 'mdi-dice-d20'" size="15px" />
                    {{ customDice.secret ? $t('game.chat.rollSecretBtn') : $t('game.chat.rollBtn') }}
                  </button>
                </div>
              </div>
            </q-menu>
          </q-btn>
          <template v-if="!embedded">
            <q-separator vertical spaced color="white" style="opacity: 0.15" />
            <q-btn dense flat round icon="close" color="grey-5" :aria-label="$t('game.chat.close')" @click="emit('close')" />
          </template>
        </div>
      </div>
      <q-separator color="white" style="opacity: 0.08" />
      <GameChatPanel ref="chatPanelRef" :isMJ="isMJ" />
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { useCustomDice } from 'src/composables/useCustomDice';
import { useCampaignPermissions } from 'src/composables/useCampaignPermissions';
import GameChatPanel from 'src/components/game/GameChatPanel.vue';

const props = withDefaults(defineProps<{
  open: boolean;
  isMJ: boolean;
  /** Inside the game sidebar: no frame, no close button, no Escape of its own. */
  embedded?: boolean;
}>(), { embedded: false });

// Dice turned off by the GM: the buttons say so instead of doing nothing.
const { canRollDice } = useCampaignPermissions();
const diceOff = computed(() => !props.isMJ && !canRollDice());

// Escape closes the chat, unless a list, the dice popup or a dialog has it.
function onKeydown(e: KeyboardEvent) {
  if (e.key !== 'Escape' || !props.open || props.embedded) return;
  if (document.querySelector('.q-menu, .q-dialog--modal')) return;
  e.preventDefault();
  e.stopPropagation();
  emit('close');
}
onMounted(() => window.addEventListener('keydown', onKeydown, true));
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown, true));

const emit = defineEmits<{ close: [] }>();

const chatPanelRef = ref<InstanceType<typeof GameChatPanel> | null>(null);

const { customDice, customDiceFormula, customDiceValid, resetCustomDice, rollCustomDice } =
  useCustomDice((f, s) => chatPanelRef.value?.quickRoll(f, s));
</script>

<style scoped lang="scss">
// ── Floating chat panel ───────────────────────────────────────────────
.floating-chat {
  position: fixed;
  top: 50px;
  right: 0;
  width: 380px;
  height: calc(100vh - 50px);
  z-index: 200;
  display: flex;
  flex-direction: column;
  background: rgba(15, 23, 42, 0.25);
  backdrop-filter: blur(16px);
  border-left: 1px solid rgba(255, 255, 255, 0.08);
  box-shadow: -4px 0 24px rgba(0, 0, 0, 0.3);
  overflow: hidden;
}

.floating-chat--embedded {
  position: static;
  width: auto;
  height: auto;
  flex: 1;
  min-height: 0;
  z-index: auto;
  background: none;
  backdrop-filter: none;
  border: 0;
  box-shadow: none;
}
.floating-chat--embedded .floating-chat__header { justify-content: flex-end; background: none; }

.floating-chat__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  background: rgba(15, 23, 42, 0.2);
  flex-shrink: 0;
}

.floating-chat .q-btn {
  color: white !important;
}

/* ── Custom dice popup ──────────────────────────────────── */
.custom-dice-popup {
  min-width: 260px;
  background: rgba(20, 17, 56, 0.96);
  backdrop-filter: blur(20px) saturate(1.4);
  -webkit-backdrop-filter: blur(20px) saturate(1.4);
  border: 1px solid rgba(167, 139, 250, 0.18);
  border-radius: 14px;
  box-shadow:
    0 16px 40px rgba(0, 0, 0, 0.50),
    0 0 0 1px rgba(255, 255, 255, 0.05),
    inset 0 1px 0 rgba(255, 255, 255, 0.07);
  overflow: hidden;
  color: #EEF2FF;
}

.cdp-bar {
  height: 3px;
  background: linear-gradient(90deg, #6366F1 0%, #A78BFA 55%, #F59E0B 100%);
}

.cdp-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px 8px;
  background: rgba(99, 102, 241, 0.08);
  border-bottom: 1px solid rgba(167, 139, 250, 0.10);
}

.cdp-header-icon {
  width: 24px;
  height: 24px;
  border-radius: 6px;
  background: rgba(99, 102, 241, 0.18);
  border: 1px solid rgba(167, 139, 250, 0.22);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #A78BFA;
}

.cdp-title {
  font-family: 'Gloock', serif;
  font-size: 13px;
  color: #EEF2FF;
}

.cdp-body {
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.cdp-inputs-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.cdp-sep {
  font-size: 14px;
  font-weight: 700;
  color: rgba(165, 180, 252, 0.55);
  flex-shrink: 0;
}

.cdp-input {
  width: 64px !important;

  :deep(.q-field__control) {
    background: rgba(255, 255, 255, 0.05);
    border-radius: 7px;
  }
  :deep(.q-field--outlined .q-field__control:before) {
    border-color: rgba(167, 139, 250, 0.20);
    border-radius: 7px;
  }
  :deep(.q-field--outlined.q-field--focused .q-field__control:after) {
    border-color: rgba(99, 102, 241, 0.55);
    border-radius: 7px;
  }
  :deep(.q-field__label) { color: rgba(165, 180, 252, 0.50); font-family: 'Inter', sans-serif; font-size: 11px; }
  :deep(.q-field__native) { color: #EEF2FF; font-family: 'Inter', sans-serif; font-size: 13px; }
}

.cdp-formula {
  font-size: 12px;
  font-weight: 600;
  color: #A78BFA;
  font-family: 'Inter', sans-serif;
  background: rgba(99, 102, 241, 0.08);
  border: 1px solid rgba(99, 102, 241, 0.15);
  border-radius: 6px;
  padding: 4px 10px;
  text-align: center;
  letter-spacing: 0.04em;
}

.cdp-toggle-row {
  display: flex;
  align-items: center;
}

.cdp-toggle-label {
  font-size: 12px !important;
  color: rgba(165, 180, 252, 0.55) !important;
  font-family: 'Inter', sans-serif;

  :deep(.q-toggle__label) { font-size: 12px; color: rgba(165, 180, 252, 0.55); font-family: 'Inter', sans-serif; }
}

.cdp-roll-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  padding: 7px 14px;
  border-radius: 8px;
  border: none;
  cursor: pointer;
  font-size: 13px;
  font-weight: 600;
  font-family: 'Inter', sans-serif;
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%);
  color: #fff;
  box-shadow: 0 4px 12px rgba(99, 102, 241, 0.40);
  transition: box-shadow 150ms, transform 150ms;

  &:hover:not(:disabled) {
    box-shadow: 0 6px 16px rgba(99, 102, 241, 0.55);
    transform: translateY(-1px);
  }

  &:disabled {
    opacity: 0.40;
    cursor: not-allowed;
    transform: none;
  }

  &--secret {
    background: linear-gradient(135deg, #7C3AED 0%, #6D28D9 100%);
    box-shadow: 0 4px 12px rgba(124, 58, 237, 0.40);
    &:hover:not(:disabled) { box-shadow: 0 6px 16px rgba(124, 58, 237, 0.55); }
  }
}

.chat-slide-enter-active,
.chat-slide-leave-active {
  transition: transform 0.25s ease, opacity 0.25s ease;
}
.chat-slide-enter-from,
.chat-slide-leave-to {
  transform: translateX(100%);
  opacity: 0;
}
</style>
