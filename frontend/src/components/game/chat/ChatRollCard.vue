<template>
  <article
    class="chat-roll"
    :class="{
      'chat-roll--crit': isCrit(message),
      'chat-roll--fail': isFumble(message),
      'chat-roll--secret': message.messageType !== 1,
    }"
    :aria-label="rollAria(message)"
  >
    <div class="chat-roll-head">
      <span class="chat-who" :style="whoStyle(message)">{{ whoName(message) }}</span>
      <span class="chat-roll-what">· {{ rollLabel(message.diceLabel) ? `${rollLabel(message.diceLabel)} ` : '' }}({{ message.diceFormula }})</span>
      <span v-if="message.messageType !== 1" class="chat-tag chat-tag--secret"><q-icon name="mdi-eye-off-outline" size="11px" />{{ t('game.chat.toast.secret') }}</span>
      <time class="chat-time">{{ formatTime(message.createdAt) }}</time>
      <button v-if="isMJ" type="button" class="chat-del" :aria-label="t('game.chatPanel.deleteBtn')" @click="emit('delete')">
        <q-icon name="mdi-delete-outline" size="15px" />
      </button>
    </div>
    <template v-if="message.messageType === 3">
      <span class="chat-roll-res chat-roll-res--masked" aria-hidden="true">?</span>
      <span class="chat-roll-det">{{ t('game.chat.toast.maskedResult') }}</span>
    </template>
    <template v-else>
      <span class="chat-roll-res">
        {{ rollResult(message) }}<small v-if="isPoolRoll(message.diceFormula)">{{ t('game.chat.toast.successes') }}</small>
      </span>
      <span class="chat-roll-det">
        <span v-for="(d, i) in parseDice(message.diceDetails)" :key="i" class="chat-die" :class="dieClass(message, d, i)">{{ d }}</span>
        <template v-if="isPoolRoll(message.diceFormula)">
          · {{ parseDice(message.diceDetails).length }} {{ t('game.chatPanel.dice') }}<template v-if="rollResistance(message.diceLabel)"> − {{ rollResistance(message.diceLabel) }} {{ t('game.chatPanel.resistance') }}</template>
        </template>
        <template v-else-if="rollModifier(message)">{{ rollModifier(message) > 0 ? '+' : '−' }} {{ Math.abs(rollModifier(message)) }}</template>
        <b v-if="rollUnder(message) !== null" :class="rollUnder(message) ? 'chat-crit' : 'chat-fumble'">
          · {{ t(rollUnder(message) ? 'game.chatPanel.underSuccess' : 'game.chatPanel.underFailure', { target: rollTarget(message.diceLabel) }) }}
        </b>
        <b v-else-if="isCrit(message)" class="chat-crit">· {{ t('game.chatPanel.crit') }}</b>
        <b v-else-if="isFumble(message)" class="chat-fumble">· {{ t('game.chatPanel.fumble') }}</b>
      </span>
    </template>
  </article>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import type { ChatMessageDto } from 'src/interfaces/api/world/chatMessageDto';
import {
  parseDice, isPoolRoll, isCrit, isFumble, rollLabel, rollResistance, rollModifier, rollResult, rollTarget, rollUnder, keepRule, keptIndexes, keptD20,
} from 'src/utils/chatRoll';
import { useChatMembers } from './useChatMembers';

/** Roll card: a roll, a secret roll, or the masked notice of another's secret roll. */
defineProps<{ message: ChatMessageDto; isMJ: boolean }>();
const emit = defineEmits<{ delete: [] }>();

const { t } = useI18n();
const { whoName, whoStyle, formatTime } = useChatMembers();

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
</script>

<style scoped src="./chat.css"></style>

<style scoped>
.chat-roll:hover .chat-del { opacity: 1; }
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
</style>
