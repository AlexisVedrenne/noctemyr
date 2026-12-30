<template>
  <li
    class="cr"
    :class="{ 'cr--now': active, 'cr--down': down, 'cr--selected': selected, 'cr--target': targeted }"
    :aria-current="active ? 'step' : undefined"
  >
    <span v-if="isMJ" class="cr-grip" aria-hidden="true"><q-icon name="mdi-drag-vertical" size="16px" /></span>

    <!-- Selection (participants whose HP this user may change) -->
    <q-checkbox
      v-if="canEdit"
      :model-value="!!selected"
      :aria-label="t('game.combatPanel.selectName', { name: p.name })"
      dense size="xs" class="cr-check"
      @update:model-value="emit('toggle-select', p.id)"
      @click.stop
    />

    <!-- Portrait: a click centres the map on the token -->
    <component
      :is="p.tokenId ? 'button' : 'span'"
      :type="p.tokenId ? 'button' : undefined"
      class="cr-focus"
      :aria-label="p.tokenId ? t('game.combatPanel.focusName', { name: p.name }) : undefined"
      @click="p.tokenId && emit('focus', p.tokenId)"
    >
      <CombatPortrait :character="character" :name="p.name" :size="36" class="cr-portrait" />
    </component>

    <!-- Name, then HP (bar, value, -1 / +1 for whoever may change them) -->
    <div class="cr-text">
      <div class="cr-line">
        <component
          :is="p.tokenId ? 'button' : 'span'"
          :type="p.tokenId ? 'button' : undefined"
          class="cr-name"
          tabindex="-1"
          :title="p.name"
          @click="p.tokenId && emit('focus', p.tokenId)"
        >{{ p.name }}</component>
        <span v-if="down" class="cr-down">{{ t('game.combatPanel.down') }}</span>
      </div>
      <div v-if="showHpCol" class="cr-hp" @click.stop>
        <template v-if="hp.max > 0">
          <button
            v-if="canEdit" type="button" class="cr-step" :disabled="hp.current <= 0"
            :aria-label="t('game.combatPanel.hpLess', { name: p.name })"
            @click="applyHp([p.id], 1, 'damage')"
          ><q-icon name="mdi-minus" size="14px" /></button>
          <span class="cr-bar" :class="flashes[p.id] ? `hp--${flashes[p.id]}` : null">
            <span class="cr-fill" :class="`cr-fill--${hpLevel}`" :style="{ transform: `scaleX(${hpPct})` }" />
          </span>
          <button
            v-if="canEdit" type="button" class="cr-step" :disabled="hp.current >= hp.max"
            :aria-label="t('game.combatPanel.hpMore', { name: p.name })"
            @click="applyHp([p.id], 1, 'heal')"
          ><q-icon name="mdi-plus" size="14px" /></button>
          <button
            v-if="canEdit" type="button" class="cr-hp-val cr-hp-val--btn"
            :aria-label="t('game.combatPanel.hpOf', { name: p.name, current: hp.current, max: hp.max })"
            @click="emit('edit-hp', p)"
          >{{ hp.current }}/{{ hp.max }}</button>
          <span v-else class="cr-hp-val">{{ hp.current }}/{{ hp.max }}</span>
        </template>
        <button
          v-else-if="canEdit" type="button" class="cr-hp-val cr-hp-val--btn"
          :aria-label="t('game.combatPanel.hp.title', { name: p.name })"
          @click="emit('edit-hp', p)"
        >{{ t('game.combatPanel.hp.noHp') }}</button>
      </div>
    </div>

    <span class="cr-init" :title="t('game.combatPanel.initiativeOf', { n: p.initiative })">
      <q-icon name="mdi-dice-d20" size="12px" aria-hidden="true" />
      <span :aria-label="t('game.combatPanel.initiativeOf', { n: p.initiative })">{{ p.initiative }}</span>
    </span>

    <!-- Row actions: the target always shows (testers never found it on hover), the removal on hover / focus -->
    <div class="cr-actions">
      <button
        type="button" class="cr-act cr-act--target"
        :aria-pressed="targeted"
        :aria-label="targeted ? t('game.combatPanel.untargetName', { name: p.name }) : t('game.combatPanel.targetName', { name: p.name })"
        @click.stop="combatStore.setTarget(targeted ? null : p.id)"
      >
        <q-icon :name="targeted ? 'mdi-target' : 'mdi-target-variant'" size="16px" />
        <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">
          {{ targeted ? t('game.combatPanel.tooltipUntarget') : t('game.combatPanel.tooltipTarget') }}
        </q-tooltip>
      </button>
      <button
        v-if="isMJ" type="button" class="cr-act cr-act--remove"
        :aria-label="t('game.combatPanel.removeName', { name: p.name })"
        @click.stop="onRemove"
      >
        <q-icon name="mdi-close" size="16px" />
        <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ t('game.combatPanel.tooltipRemove') }}</q-tooltip>
      </button>
    </div>
  </li>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { computed } from 'vue';
import { CombatStore } from 'src/stores/combat';
import { CampaignStore } from 'src/stores/campaign';
import { CharacterStore } from 'src/stores/character';
import type { CombatParticipantDto } from 'src/interfaces/api/combat/combatParticipantDto';
import { useCombatRules } from 'src/composables/game/useCombatRules';
import { useHpFlash } from 'src/composables/game/useHpFlash';
import { useSeuilConfirm } from 'src/composables/ui/useSeuilConfirm';
import CombatPortrait from './CombatPortrait.vue';

const { t } = useI18n();

const props = defineProps<{
  participant: CombatParticipantDto;
  /** Whose turn it is. */
  active: boolean;
  isMJ: boolean;
  /** Ticked for a grouped damage / heal. */
  selected?: boolean;
}>();
const emit = defineEmits<{
  'edit-hp': [participant: CombatParticipantDto];
  'toggle-select': [participantId: string];
  focus: [tokenId: string];
}>();

const combatStore = CombatStore();
const campaignStore = CampaignStore();
const characterStore = CharacterStore();
const { participantHp, canEditHp, applyHp, canSeeHp } = useCombatRules();
const { confirm } = useSeuilConfirm();

const p = computed(() => props.participant);
const canEdit = computed(() => canEditHp(p.value, props.isMJ));
// Hidden HP (campaign setting): no bar, no value and no "down" either (it would give the 0 away).
const showHpCol = computed(() => canSeeHp(p.value, props.isMJ));
const targeted = computed(() => combatStore.targetParticipantId === p.value.id);
const character = computed(() => (p.value.characterId
  ? characterStore.getCharacters.find((c) => c.id === p.value.characterId) ?? null
  : null));

const hp = computed(() => participantHp(p.value));
const hpPct = computed(() => (hp.value.max > 0 ? Math.max(0, Math.min(1, hp.value.current / hp.value.max)) : 0));
const hpLevel = computed(() => (hpPct.value > 0.5 ? 'ok' : hpPct.value > 0.25 ? 'warn' : 'low'));
const down = computed(() => showHpCol.value && hp.value.max > 0 && hp.value.current <= 0);
const flashes = useHpFlash(() => ({ [p.value.id]: hp.value.max > 0 ? hp.value.current : null }));

// Confirmed first: the participant's initiative is lost (it would have to roll again).
async function onRemove() {
  const ok = await confirm({
    title: t('game.combatPanel.removeDialog.title'),
    message: t('game.combatPanel.removeDialog.msg', { name: p.value.name }),
    confirmLabel: t('game.combatPanel.removeDialog.confirmBtn'),
    icon: 'mdi-account-remove-outline',
    danger: true,
  });
  if (!ok || !campaignStore.currentCampaignId || !combatStore.session) return;
  await combatStore.removeParticipant(campaignStore.currentCampaignId, combatStore.session.id, p.value.id);
}
</script>

<style scoped>
.cr {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px 8px 12px;
  border-bottom: 1px solid var(--line-soft);
  transition: background 0.12s;
}
.cr:hover, .cr:focus-within { background: rgba(16, 33, 74, 0.6); }
.cr--selected { background: rgba(253, 200, 0, 0.05); }
/* Current turn: gold edge, gold name */
.cr--now { background: var(--night-2); }
.cr--now::before { content: ''; position: absolute; left: 0; top: 6px; bottom: 6px; width: 3px; border-radius: 0 2px 2px 0; background: var(--gold); }
.cr--now .cr-name { color: var(--gold); }
.cr--down .cr-portrait { filter: grayscale(1); opacity: 0.5; }
.cr--down .cr-name { color: var(--ink-muted); text-decoration: line-through; text-decoration-color: rgba(248, 113, 113, 0.6); }

.cr-grip { flex-shrink: 0; width: 12px; margin-left: -6px; display: grid; place-items: center; color: var(--ink-muted); opacity: 0.45; cursor: grab; }
.cr:hover .cr-grip { opacity: 1; }
.cr-check { flex-shrink: 0; margin: 0 -6px; }

.cr-focus { flex-shrink: 0; display: grid; padding: 0; border: 0; border-radius: 50%; background: none; }
button.cr-focus { cursor: pointer; transition: transform 80ms var(--sg-ease); }
button.cr-focus:hover { transform: scale(1.06); }
.cr--now .cr-portrait { box-shadow: 0 0 0 2px var(--night-2), 0 0 0 4px var(--gold); }
.cr-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.cr-line { display: flex; align-items: baseline; gap: 6px; min-width: 0; }
.cr-name {
  min-width: 0;
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--ink);
  text-align: left;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
button.cr-name { cursor: pointer; }
button.cr-name:hover { text-decoration: underline; text-decoration-color: var(--line); text-underline-offset: 3px; }
.cr--down button.cr-name:hover { text-decoration: line-through; }
.cr-down { flex-shrink: 0; font-size: 0.625rem; letter-spacing: 0.08em; text-transform: uppercase; color: var(--danger); }

.cr-init {
  flex-shrink: 0;
  min-width: 34px;
  height: 22px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 2px;
  padding: 0 5px;
  border: 1px solid var(--line);
  border-radius: 4px;
  color: var(--gold);
  font-size: 0.75rem;
  font-variant-numeric: tabular-nums;
}

.cr-hp { display: flex; align-items: center; gap: 2px; min-width: 0; }
.cr-bar { position: relative; flex: 1; min-width: 40px; height: 6px; border-radius: 3px; overflow: hidden; background: rgba(255, 255, 255, 0.08); }
.cr-fill { position: absolute; inset: 0; transform-origin: left center; transition: transform 350ms var(--sg-ease); }
.cr-fill--ok { background: var(--ok); }
.cr-fill--warn { background: var(--warn); }
.cr-fill--low { background: var(--danger); }
.cr-step {
  width: 20px;
  height: 20px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: none;
  color: var(--ink-muted);
  cursor: pointer;
}
.cr-step:hover:not(:disabled) { color: var(--ink); background: var(--night-0); }
.cr-step:disabled { opacity: 0.3; cursor: default; }
.cr-hp-val { flex-shrink: 0; min-width: 44px; text-align: right; font-size: 0.6875rem; color: var(--ink-muted); font-variant-numeric: tabular-nums; }
.cr-hp-val--btn { padding: 0 2px; border: 0; border-radius: 3px; background: none; font-family: inherit; cursor: pointer; }
.cr-hp-val--btn:hover { color: var(--gold); }

.cr-actions { flex-shrink: 0; display: flex; gap: 2px; }
.cr-act {
  width: 26px;
  height: 26px;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: none;
  color: var(--ink-muted);
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.12s, color 0.12s, background 0.12s;
}
.cr:hover .cr-act, .cr:focus-within .cr-act, .cr-act--target { opacity: 1; }
.cr-act:hover { background: var(--night-0); color: var(--ink); }
.cr-act--target[aria-pressed='true'] { color: var(--danger); background: rgba(248, 113, 113, 0.14); }
.cr-act--remove:hover { color: var(--danger); }
/* Touch screens: no hover, the actions stay shown */
@media (hover: none) { .cr-act { opacity: 1; } }

.cr-focus:focus-visible, .cr-step:focus-visible, .cr-hp-val--btn:focus-visible, .cr-act:focus-visible { outline: none; box-shadow: var(--sg-focus); opacity: 1; }
</style>
