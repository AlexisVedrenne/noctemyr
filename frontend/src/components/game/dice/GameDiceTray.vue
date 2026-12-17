<template>
  <div class="sg-dice-tray" role="group" :aria-label="t('game.tokenBar.roll')">
    <div class="dt-row">
      <button
        v-for="d in DICE"
        :key="d"
        type="button"
        class="dt-die"
        :class="{ 'dt-die--d20': d === 20 }"
        :disabled="diceOff"
        :aria-label="t('game.tokenBar.rollDie', { n: d })"
        @click="emit('roll', `1d${d}`, secret)"
      >d{{ d }}</button>
    </div>

    <!-- Any formula: count, faces, bonus -->
    <p class="dt-kicker">{{ t('game.chat.customFormula') }}</p>
    <div class="dt-formula">
      <input v-model.number="count" type="number" min="1" max="100" class="dt-num" :aria-label="t('game.chat.dicesLabel')" />
      <span class="dt-sep" aria-hidden="true">d</span>
      <input v-model.number="sides" type="number" min="2" max="1000" class="dt-num" :aria-label="t('game.chat.facesLabel')" />
      <span class="dt-sep" aria-hidden="true">±</span>
      <input v-model.number="modifier" type="number" min="-999" max="999" class="dt-num" :aria-label="t('game.chat.modLabel')" />
      <button type="button" class="dt-go" :disabled="diceOff || !valid" @click="emit('roll', formula, secret)">
        {{ t('game.chat.rollBtn') }} <b>{{ formula }}</b>
      </button>
    </div>

    <label class="dt-secret">
      <input v-model="secret" type="checkbox" />
      <span>{{ t('game.tokenBar.secret') }}</span>
    </label>
    <p v-if="diceOff" class="dt-off" role="note">{{ t('game.chatPanel.diceOff') }}</p>
    <p v-else class="dt-hint">{{ t('game.tokenBar.chatHint') }} <kbd>/r 2d6+3</kbd> <kbd>/sr 1d20</kbd></p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';

/**
 * Dice tray of the game HUD (token bar, chat): one die in a click, any formula,
 * secret roll. Emits the formula; the caller sends it to the chat.
 */
const props = defineProps<{ diceOff?: boolean; /** "Secret roll" ticked at first (GM companion). */ secretByDefault?: boolean }>();
const emit = defineEmits<{ roll: [formula: string, secret: boolean] }>();
const { t } = useI18n();

const DICE = [4, 6, 8, 10, 12, 20, 100];
const secret = ref(!!props.secretByDefault);
const count = ref(2);
const sides = ref(6);
const modifier = ref(0);

const valid = computed(() => Number.isInteger(count.value) && count.value >= 1 && count.value <= 100
  && Number.isInteger(sides.value) && sides.value >= 2 && sides.value <= 1000 && Number.isInteger(modifier.value));
const formula = computed(() => {
  const m = modifier.value;
  return `${count.value}d${sides.value}${m > 0 ? `+${m}` : m < 0 ? `${m}` : ''}`;
});
</script>

<style scoped>
.sg-dice-tray { display: flex; flex-direction: column; gap: 8px; padding: 10px; font-family: var(--font-mono); font-size: 0.75rem; color: var(--ink); }
.dt-row { display: flex; gap: 4px; }
.dt-die {
  width: 38px;
  height: 38px;
  border: 1px solid var(--line-soft);
  border-radius: 6px;
  background: var(--night-0);
  color: var(--ink-muted);
  font: inherit;
  cursor: pointer;
  transition: border-color 0.12s, color 0.12s, transform 80ms var(--sg-ease);
}
.dt-die:hover:not(:disabled) { border-color: var(--gold); color: var(--gold); }
.dt-die:active:not(:disabled) { transform: scale(0.94); }
.dt-die--d20 { border-color: var(--line); color: var(--gold); }
.dt-kicker { margin: 4px 0 0; font-size: 0.625rem; letter-spacing: 0.12em; text-transform: uppercase; color: var(--ink-muted); }
.dt-formula { display: flex; align-items: center; gap: 4px; }
.dt-num {
  width: 46px;
  height: 32px;
  padding: 0 6px;
  border: 1px solid var(--line-soft);
  border-radius: 4px;
  background: var(--night-0);
  color: var(--ink);
  font: inherit;
  text-align: center;
  -moz-appearance: textfield;
}
.dt-num::-webkit-outer-spin-button,
.dt-num::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
.dt-num:focus { outline: none; border-color: var(--gold); }
.dt-sep { color: var(--ink-muted); }
.dt-go {
  flex: 1;
  height: 32px;
  padding: 0 10px;
  border: 1px solid var(--line);
  border-radius: 4px;
  background: var(--night-2);
  color: var(--ink);
  font: inherit;
  white-space: nowrap;
  cursor: pointer;
  transition: border-color 0.12s, transform 80ms var(--sg-ease);
}
.dt-go b { color: var(--gold); font-weight: 500; }
.dt-go:hover:not(:disabled) { border-color: var(--gold); }
.dt-go:active:not(:disabled) { transform: scale(0.97); }
.dt-die:disabled, .dt-go:disabled { opacity: 0.4; cursor: default; }
.dt-die:focus-visible, .dt-go:focus-visible { outline: none; box-shadow: var(--sg-focus); }
.dt-secret { display: inline-flex; align-items: center; gap: 8px; color: var(--ink-muted); cursor: pointer; }
.dt-secret input { accent-color: #FDC800; width: 16px; height: 16px; }
.dt-hint, .dt-off { margin: 0; font-size: 0.6875rem; color: var(--ink-muted); white-space: nowrap; }
.dt-off { color: var(--warn); white-space: normal; }
.dt-hint kbd { font: 500 0.6875rem var(--font-mono); padding: 0 4px; border: 1px solid var(--line-soft); border-radius: 3px; }
</style>
