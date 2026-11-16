<template>
  <q-dialog v-model="open">
    <div class="combat-dialog combat-dialog--hp">
      <div class="header-bar" />

      <div class="dialog-header">
        <div class="header-icon">
          <q-icon name="mdi-heart-pulse" size="14px" />
        </div>
        <div class="header-title">{{ $t('game.combatPanel.hp.title', { name: participant?.name }) }}</div>
        <q-btn flat round dense icon="mdi-close" color="white" size="sm" @click="open = false" />
      </div>

      <div class="dialog-body">
        <q-input
          v-model.number="hpEditCurrent"
          :label="$t('game.combatPanel.hp.currentLabel')"
          type="number" outlined dense dark color="primary"
          :min="0" :max="hpEditMax"
          class="dialog-input"
        >
          <template #prepend>
            <q-icon name="mdi-heart-outline" color="primary" size="18px" />
          </template>
        </q-input>

        <q-input
          v-model.number="hpEditMax"
          :label="$t('game.combatPanel.hp.maxLabel')"
          type="number" outlined dense dark color="primary"
          :min="1"
          :readonly="maxLocked"
          class="dialog-input"
        >
          <template #prepend>
            <q-icon name="mdi-heart-plus-outline" color="primary" size="18px" />
          </template>
        </q-input>

        <div>
          <div class="field-label">{{ $t('game.combatPanel.hp.quickApply') }}</div>
          <div class="quick-hp-row">
            <button class="quick-btn quick-btn--neg" @click="hpEditCurrent = Math.max(0, hpEditCurrent - 5)">−5</button>
            <button class="quick-btn quick-btn--neg" @click="hpEditCurrent = Math.max(0, hpEditCurrent - 3)">−3</button>
            <button class="quick-btn quick-btn--neg" @click="hpEditCurrent = Math.max(0, hpEditCurrent - 1)">−1</button>
            <button class="quick-btn quick-btn--pos" @click="hpEditCurrent = Math.min(hpEditMax, hpEditCurrent + 1)">+1</button>
            <button class="quick-btn quick-btn--pos" @click="hpEditCurrent = Math.min(hpEditMax, hpEditCurrent + 3)">+3</button>
            <button class="quick-btn quick-btn--pos" @click="hpEditCurrent = Math.min(hpEditMax, hpEditCurrent + 5)">+5</button>
          </div>
        </div>
      </div>

      <div class="dialog-footer">
        <button class="btn-cancel" @click="open = false">{{ $t('common.cancel') }}</button>
        <q-btn
          :label="$t('game.combatPanel.hp.applyBtn')" icon="mdi-check"
          no-caps
          class="btn-submit"
          @click="submitHpEdit"
        />
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { ref, watch } from 'vue';
import type { CombatParticipantDto } from 'src/interfaces/api/combat/combatParticipantDto';
import { useCombatRules } from 'src/composables/useCombatRules';

const { t: $t } = useI18n();

/** GM: set a participant's current / max HP (written to the sheet when it has a token). */
const props = defineProps<{ participant: CombatParticipantDto | null }>();
const open = defineModel<boolean>({ required: true });

const { isSheetBacked, participantHp, setParticipantHp } = useCombatRules();

const hpEditCurrent = ref(0);
const hpEditMax = ref(1);
// Max HP of a sheet-backed participant is derived from its sheet: shown, not editable.
const maxLocked = ref(false);

watch(open, (isOpen) => {
  if (!isOpen || !props.participant) return;
  const hp = participantHp(props.participant);
  maxLocked.value = isSheetBacked(props.participant);
  hpEditCurrent.value = hp.current;
  hpEditMax.value = hp.max > 0 ? hp.max : 10;
});

async function submitHpEdit() {
  if (!props.participant) return;
  open.value = false;
  await setParticipantHp(props.participant, hpEditCurrent.value, hpEditMax.value);
}
</script>

<style scoped lang="scss">
@use './combat-dialog';

/* ── HP dialog internals ────────────────────────────────── */
.field-label {
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: rgba(165, 180, 252, 0.55);
  margin-bottom: 6px;
}

.quick-hp-row {
  display: flex;
  gap: 6px;
}

.quick-btn {
  flex: 1;
  padding: 5px 4px;
  border-radius: 7px;
  border: 1px solid;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  font-family: 'Inter', sans-serif;
  transition: all 120ms;

  &--neg {
    background: rgba(239, 68, 68, 0.08);
    border-color: rgba(239, 68, 68, 0.22);
    color: #F87171;
    &:hover { background: rgba(239, 68, 68, 0.16); }
  }

  &--pos {
    background: rgba(52, 211, 153, 0.08);
    border-color: rgba(52, 211, 153, 0.22);
    color: #34D399;
    &:hover { background: rgba(52, 211, 153, 0.16); }
  }
}
</style>
