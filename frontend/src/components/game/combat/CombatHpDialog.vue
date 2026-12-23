<template>
  <q-dialog v-model="open">
    <div class="seuil-dialog seuil-dialog--narrow cb-hp" role="dialog" :aria-labelledby="titleId">
      <SeuilDialogHead
        :title="participants.length === 1
          ? t('game.combatPanel.hp.title', { name: participants[0]?.name })
          : t('game.combatPanel.hp.titleMany', { count: participants.length })"
        :subtitle="single && hpNow ? t('game.combatPanel.hp.now', { current: hpNow.current, max: hpNow.max }) : null"
        icon="mdi-heart-pulse"
        :title-id="titleId"
        @close="open = false"
      />

      <div class="seuil-dialog-body">
        <ul v-if="participants.length > 1" class="cb-targets">
          <li v-for="p in participants" :key="p.id">{{ p.name }}</li>
        </ul>

        <!-- Damage / heal: through the server (sheet, participant, chat log) -->
        <q-input
          v-model.number="amount"
          :label="t('game.combatPanel.hp.amountLabel')"
          type="number" outlined dense
          :min="1"
          stack-label
          autofocus
          @keyup.enter="apply('damage')"
        >
          <template #prepend><q-icon name="mdi-heart-pulse" size="18px" /></template>
        </q-input>
        <div class="cb-apply">
          <button type="button" class="cb-apply-btn cb-apply-btn--damage" :disabled="!validAmount || busy" @click="apply('damage')">
            <q-icon name="mdi-sword" size="18px" />{{ t('game.combatPanel.hp.damageBtn') }}
          </button>
          <button type="button" class="cb-apply-btn cb-apply-btn--heal" :disabled="!validAmount || busy" @click="apply('heal')">
            <q-icon name="mdi-heart-plus" size="18px" />{{ t('game.combatPanel.hp.healBtn') }}
          </button>
        </div>
        <p class="seuil-dialog-hint">{{ t('game.combatPanel.hp.enterHint') }}</p>

        <!-- GM, one participant: set the values directly -->
        <section v-if="canSetDirectly" class="seuil-dialog-section cb-direct">
          <h3 class="seuil-dialog-section-title">{{ t('game.combatPanel.hp.setDirectly') }}</h3>
          <div class="cb-direct-fields">
            <q-input
              v-model.number="hpEditCurrent"
              :label="t('game.combatPanel.hp.currentLabel')"
              type="number" outlined dense
              :min="0" :max="hpEditMax"
            />
            <q-input
              v-model.number="hpEditMax"
              :label="t('game.combatPanel.hp.maxLabel')"
              type="number" outlined dense
              :min="1"
              :readonly="maxLocked"
              :hint="maxLocked ? t('game.combatPanel.hp.maxFromSheet') : undefined"
            />
          </div>
          <div class="cb-quick" role="group" :aria-label="t('game.combatPanel.hp.quickApply')">
            <button v-for="d in [-5, -3, -1]" :key="d" type="button" class="cb-quick-btn cb-quick-btn--neg" @click="nudge(d)">−{{ -d }}</button>
            <button v-for="d in [1, 3, 5]" :key="d" type="button" class="cb-quick-btn cb-quick-btn--pos" @click="nudge(d)">+{{ d }}</button>
          </div>
        </section>
      </div>

      <div v-if="canSetDirectly" class="seuil-dialog-foot">
        <q-btn flat no-caps class="seuil-dialog-cancel" :label="t('common.cancel')" @click="open = false" />
        <q-btn unelevated no-caps class="seuil-dialog-ok" icon="mdi-check" :label="t('game.combatPanel.hp.applyBtn')" @click="submitHpEdit" />
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { computed, ref, watch } from 'vue';
import type { CombatParticipantDto } from 'src/interfaces/api/combat/combatParticipantDto';
import type { CombatHpKind } from 'src/interfaces/api/combat/applyCombatHpDto';
import { useCombatRules } from 'src/composables/game/useCombatRules';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';

const { t } = useI18n();

/**
 * Damage / heal on one or several participants (GM: anyone, player: own characters).
 * GM with a single participant: current / max HP can also be set directly.
 */
const props = defineProps<{ participants: CombatParticipantDto[]; isMJ: boolean }>();
const emit = defineEmits<{ applied: [] }>();
const open = defineModel<boolean>({ required: true });

const titleId = `cb-hp-${Math.random().toString(36).slice(2, 8)}`;
const { isSheetBacked, participantHp, setParticipantHp, applyHp } = useCombatRules();

const amount = ref<number | null>(null);
const busy = ref(false);
const validAmount = computed(() => Number.isInteger(amount.value) && (amount.value ?? 0) >= 1);
const single = computed(() => (props.participants.length === 1 ? props.participants[0] ?? null : null));
const hpNow = computed(() => {
  if (!single.value) return null;
  const hp = participantHp(single.value);
  return hp.max > 0 ? hp : null;
});
const canSetDirectly = computed(() => props.isMJ && !!single.value);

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

function nudge(delta: number) {
  hpEditCurrent.value = Math.max(0, Math.min(hpEditMax.value, hpEditCurrent.value + delta));
}

watch(open, (isOpen) => {
  if (!isOpen) return;
  amount.value = null;
  if (!single.value) return;
  const hp = participantHp(single.value);
  maxLocked.value = isSheetBacked(single.value);
  hpEditCurrent.value = hp.current;
  hpEditMax.value = hp.max > 0 ? hp.max : 10;
});

async function submitHpEdit() {
  if (!single.value) return;
  const target = single.value;
  open.value = false;
  await setParticipantHp(target, hpEditCurrent.value, hpEditMax.value);
}
</script>

<style scoped>
.cb-targets { display: flex; flex-wrap: wrap; gap: 4px; margin: 0; padding: 0; list-style: none; }
.cb-targets li { padding: 2px 8px; border: 1px solid var(--sd-line-soft); border-radius: 4px; font-size: 0.75rem; color: var(--sd-ink); }

.cb-apply { display: flex; gap: 8px; }
.cb-apply-btn {
  flex: 1;
  min-height: 40px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border: 1px solid;
  border-radius: 4px;
  font-family: var(--sd-display);
  font-size: 1rem;
  cursor: pointer;
  transition: background 0.12s, transform 80ms;
}
.cb-apply-btn:active:not(:disabled) { transform: translateY(1px); }
.cb-apply-btn:disabled { opacity: 0.4; cursor: default; }
.cb-apply-btn--damage { background: rgba(185, 28, 28, 0.22); border-color: rgba(248, 113, 113, 0.5); color: #FCA5A5; }
.cb-apply-btn--damage:hover:not(:disabled) { background: rgba(185, 28, 28, 0.36); }
.cb-apply-btn--heal { background: rgba(22, 163, 74, 0.18); border-color: rgba(74, 222, 128, 0.45); color: #86EFAC; }
.cb-apply-btn--heal:hover:not(:disabled) { background: rgba(22, 163, 74, 0.3); }

.cb-direct { display: flex; flex-direction: column; gap: 12px; }
.cb-direct-fields { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.cb-quick { display: flex; gap: 6px; }
.cb-quick-btn {
  flex: 1;
  height: 30px;
  border: 1px solid;
  border-radius: 4px;
  background: none;
  font-family: var(--sd-mono);
  font-size: 0.8125rem;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  transition: background 0.12s;
}
.cb-quick-btn--neg { border-color: rgba(248, 113, 113, 0.35); color: #FCA5A5; }
.cb-quick-btn--neg:hover { background: rgba(248, 113, 113, 0.12); }
.cb-quick-btn--pos { border-color: rgba(74, 222, 128, 0.35); color: #86EFAC; }
.cb-quick-btn--pos:hover { background: rgba(74, 222, 128, 0.12); }
.cb-apply-btn:focus-visible, .cb-quick-btn:focus-visible { outline: 2px solid var(--sd-gold); outline-offset: 2px; }
</style>
