<template>
  <q-dialog v-model="open">
    <div class="combat-dialog combat-dialog--hp">
      <div class="header-bar" />

      <div class="dialog-header">
        <div class="header-icon">
          <q-icon name="mdi-heart-pulse" size="14px" />
        </div>
        <div class="header-title">
          {{ participants.length === 1
            ? $t('game.combatPanel.hp.title', { name: participants[0]?.name })
            : $t('game.combatPanel.hp.titleMany', { count: participants.length }) }}
        </div>
        <q-btn flat round dense icon="mdi-close" color="white" size="sm" @click="open = false" />
      </div>

      <div class="dialog-body">
        <div v-if="participants.length > 1" class="target-list">
          <span v-for="p in participants" :key="p.id" class="target-chip">{{ p.name }}</span>
        </div>

        <q-input
          v-model.number="amount"
          :label="$t('game.combatPanel.hp.amountLabel')"
          type="number" outlined dense dark color="primary"
          :min="1"
          stack-label
          autofocus
          class="dialog-input amount-input"
          @keyup.enter="apply('damage')"
        >
          <template #prepend>
            <q-icon name="mdi-heart-pulse" color="primary" size="18px" />
          </template>
        </q-input>

        <div class="hp-apply-row">
          <q-btn
            no-caps unelevated icon="mdi-sword" class="hp-apply-btn hp-apply-btn--damage"
            :label="$t('game.combatPanel.hp.damageBtn')" :disable="!validAmount || busy"
            @click="apply('damage')"
          />
          <q-btn
            no-caps unelevated icon="mdi-heart-plus" class="hp-apply-btn hp-apply-btn--heal"
            :label="$t('game.combatPanel.hp.healBtn')" :disable="!validAmount || busy"
            @click="apply('heal')"
          />
        </div>

        <template v-if="canSetDirectly">
        <div class="field-label section-sep">{{ $t('game.combatPanel.hp.setDirectly') }}</div>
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
        </template>
      </div>

      <div v-if="canSetDirectly" class="dialog-footer">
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
import { computed, ref, watch } from 'vue';
import type { CombatParticipantDto } from 'src/interfaces/api/combat/combatParticipantDto';
import type { CombatHpKind } from 'src/interfaces/api/combat/applyCombatHpDto';
import { useCombatRules } from 'src/composables/useCombatRules';

const { t: $t } = useI18n();

/**
 * Damage / heal on one or several participants (GM: anyone, player: own characters).
 * GM with a single participant: current / max HP can also be set directly.
 */
const props = defineProps<{ participants: CombatParticipantDto[]; isMJ: boolean }>();
const emit = defineEmits<{ applied: [] }>();
const open = defineModel<boolean>({ required: true });

const { isSheetBacked, participantHp, setParticipantHp, applyHp } = useCombatRules();

const amount = ref<number | null>(null);
const busy = ref(false);
const validAmount = computed(() => Number.isInteger(amount.value) && (amount.value ?? 0) >= 1);
const canSetDirectly = computed(() => props.isMJ && props.participants.length === 1);

async function apply(kind: CombatHpKind) {
  if (!validAmount.value || busy.value) return;
  busy.value = true;
  try {
    const ok = await applyHp(props.participants.map((p) => p.id), amount.value!, kind);
    if (ok) {
      open.value = false;
      emit('applied');
    }
  } finally {
    busy.value = false;
  }
}

const hpEditCurrent = ref(0);
const hpEditMax = ref(1);
// Max HP of a sheet-backed participant is derived from its sheet: shown, not editable.
const maxLocked = ref(false);

watch(open, (isOpen) => {
  if (!isOpen) return;
  amount.value = null;
  const single = props.participants.length === 1 ? props.participants[0] : null;
  if (!single) return;
  const hp = participantHp(single);
  maxLocked.value = isSheetBacked(single);
  hpEditCurrent.value = hp.current;
  hpEditMax.value = hp.max > 0 ? hp.max : 10;
});

async function submitHpEdit() {
  const single = props.participants.length === 1 ? props.participants[0] : null;
  if (!single) return;
  open.value = false;
  await setParticipantHp(single, hpEditCurrent.value, hpEditMax.value);
}
</script>

<style scoped lang="scss">
@use './combat-dialog';

/* ── HP dialog internals ────────────────────────────────── */
.target-list {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.target-chip {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 10px;
  background: rgba(99, 102, 241, 0.12);
  color: #C7D2FE;
}

.hp-apply-row {
  display: flex;
  gap: 8px;
}

.hp-apply-btn {
  flex: 1;
  border-radius: 8px;
  font-weight: 600;

  &--damage { background: rgba(239, 68, 68, 0.18); color: #FCA5A5; }
  &--heal { background: rgba(52, 211, 153, 0.16); color: #6EE7B7; }
}

.section-sep {
  margin-top: 6px;
  padding-top: 10px;
  border-top: 1px solid rgba(99, 102, 241, 0.12);
}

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
