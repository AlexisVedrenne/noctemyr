<template>
  <!-- Dice: always at hand, above the tabs -->
  <button type="button" class="cmp-dice-fab" :aria-label="t('game.companion.dice')" :disabled="diceOff" @click="open = true">
    <q-icon name="mdi-dice-d20-outline" size="28px" />
  </button>
  <q-dialog v-model="open" position="bottom" class="cmp-dice-dialog">
    <div class="seuil-game cmp-dice-wrap">
      <div class="cmp-dice sg-surface sg-surface--gold" role="dialog" :aria-label="t('game.companion.dice')">
        <header class="cmp-dice-head">
          <q-icon name="mdi-dice-d20-outline" size="20px" />
          <span>{{ asName ? t('game.companion.diceAs', { name: asName }) : t('game.companion.dice') }}</span>
          <button type="button" class="sg-btn sg-btn--sm" :aria-label="t('common.close')" @click="open = false">
            <q-icon name="mdi-close" size="18px" />
          </button>
        </header>
        <GameDiceTray :diceOff="!!diceOff" :secretByDefault="!!secretByDefault" @roll="roll" />
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { CampaignStore } from 'src/stores/campaign';
import { ChatStore } from 'src/stores/chat';
import GameDiceTray from 'src/components/game/dice/GameDiceTray.vue';
import { useBackLayer } from 'src/composables/game/useBackLayer';

/**
 * Floating dice button of the companion and its bottom sheet. The roll goes to the chat,
 * as `authorId` (a character; null = the user).
 */
const props = defineProps<{
  diceOff?: boolean;
  secretByDefault?: boolean;
  authorId: string | null;
  /** Shown in the sheet's title ("Roll as Aria"). */
  asName?: string | null;
}>();
const { t } = useI18n();
const campaign = CampaignStore();
const chat = ChatStore();
// Open in the address (?dice=1): the back gesture closes the bottom sheet, not the page.
const layer = useBackLayer('dice');
const open = computed({
  get: () => layer.value.value !== null,
  set: (v: boolean) => (v ? layer.open('1') : layer.close()),
});

async function roll(formula: string, secret: boolean) {
  const campaignId = campaign.currentCampaignId;
  if (!campaignId) return;
  await chat.sendMessage(`${secret ? '/sr' : '/r'} ${formula}`, campaignId, props.authorId, null);
  open.value = false;
}
</script>

<style scoped lang="scss">
.cmp-dice-fab {
  position: absolute;
  right: max(14px, calc(env(safe-area-inset-right, 0px) + 8px));
  bottom: calc(64px + 14px + var(--cmp-quick, 0px) + max(6px, env(safe-area-inset-bottom, 0px)));
  z-index: 5;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  border: 1px solid var(--gold-line);
  background: var(--gold);
  color: #111827;
  display: grid;
  place-items: center;
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.55);
  cursor: pointer;
  transition: transform 80ms var(--sg-ease);
  &:active:not(:disabled) { transform: scale(0.94); }
  &:disabled { opacity: 0.4; cursor: default; }
  &:focus-visible { outline: none; box-shadow: var(--sg-focus); }
}
</style>

<style lang="scss">
/* Dice sheet: a Quasar dialog, attached to <body> */
.cmp-dice-dialog .q-dialog__inner--bottom { padding: 0; }
.cmp-dice {
  width: 100vw;
  max-width: 560px;
  border-radius: 16px 16px 0 0;
  padding: 0 0 env(safe-area-inset-bottom, 0px);
  color: var(--ink);
}
.cmp-dice-head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 8px 8px 16px;
  border-bottom: 1px solid var(--line-soft);
  font-family: var(--font-display);
  font-size: 1.05rem;
  .q-icon { color: var(--gold); }
  span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
}
</style>
