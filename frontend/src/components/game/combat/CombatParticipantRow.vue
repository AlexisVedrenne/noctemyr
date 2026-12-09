<template>
  <div
    class="participant-row"
    :class="{ 'participant-row--active': active }"
  >
    <!-- Turn indicator -->
    <div class="turn-col">
      <q-icon
        v-if="active"
        name="mdi-crown" color="amber-4" size="13px"
      />
      <q-icon
        v-else-if="isMJ"
        name="mdi-drag-vertical" size="14px" class="drag-handle"
      />
    </div>

    <!-- Selection (participants whose HP this user may change) -->
    <q-checkbox
      v-if="canEdit"
      :model-value="selected"
      :aria-label="$t('game.combatPanel.selectName', { name: p.name })"
      dense size="xs" color="primary" class="select-col"
      @update:model-value="emit('toggle-select', p.id)"
      @click.stop
    />

    <!-- Portrait -->
    <q-avatar size="34px" :color="avatarColor(p.name)" class="portrait-col">
      <img
        v-if="p.characterId && getCharacterImage(p.characterId)"
        :src="getCharacterImage(p.characterId) ?? undefined"
      />
      <span v-else class="avatar-letter-sm">{{ p.name.charAt(0).toUpperCase() }}</span>
    </q-avatar>

    <!-- Name -->
    <div class="info-col col">
      <div class="participant-name">{{ p.name }}</div>
    </div>

    <!-- Initiative badge -->
    <div class="init-badge" :class="{ 'init-badge--active': active }">
      <q-icon name="mdi-dice-d20" size="10px" />
      <span class="init-val">{{ p.initiative }}</span>
    </div>

    <!-- HP -->
    <div v-if="isMJ || showHp || canEdit" class="hp-col" @click.stop>
      <div class="hp-bar-track">
        <div class="hp-bar-fill" :style="hpBarStyle(p)" />
      </div>
      <div
        v-if="participantHp(p).max > 0"
        class="hp-text row items-center justify-center q-gutter-xs no-wrap"
      >
        <q-btn v-if="canEdit" flat round dense size="xs" icon="remove" color="red-4"
          :aria-label="$t('game.combatPanel.hpLess', { name: p.name })"
          @click="applyHp([p.id], 1, 'damage')" :disable="participantHp(p).current <= 0" />
        <button
          v-if="canEdit"
          type="button"
          class="hp-val hp-val-btn"
          :aria-label="$t('game.combatPanel.hpOf', { name: p.name, current: participantHp(p).current, max: participantHp(p).max })"
          @click="emit('edit-hp', p)"
        >{{ participantHp(p).current }}/{{ participantHp(p).max }}</button>
        <span v-else class="hp-val">{{ participantHp(p).current }}/{{ participantHp(p).max }}</span>
        <q-btn v-if="canEdit" flat round dense size="xs" icon="add" color="green-4"
          :aria-label="$t('game.combatPanel.hpMore', { name: p.name })"
          @click="applyHp([p.id], 1, 'heal')" :disable="participantHp(p).current >= participantHp(p).max" />
      </div>
      <button
        v-else-if="canEdit"
        type="button"
        class="hp-text text-center hp-val hp-val-btn"
        :aria-label="$t('game.combatPanel.hp.title', { name: p.name })"
        @click="emit('edit-hp', p)"
      >—</button>
      <div v-else class="hp-text text-center hp-val">—</div>
    </div>

    <!-- Target button -->
    <q-btn
      flat round dense size="xs"
      :icon="combatStore.targetParticipantId === p.id ? 'mdi-target' : 'mdi-target-variant'"
      :color="combatStore.targetParticipantId === p.id ? 'red-4' : 'blue-grey-6'"
      :aria-label="combatStore.targetParticipantId === p.id ? $t('game.combatPanel.untargetName', { name: p.name }) : $t('game.combatPanel.targetName', { name: p.name })"
      @click.stop="combatStore.setTarget(combatStore.targetParticipantId === p.id ? null : p.id)"
    >
      <q-tooltip>{{ combatStore.targetParticipantId === p.id ? $t('game.combatPanel.tooltipUntarget') : $t('game.combatPanel.tooltipTarget') }}</q-tooltip>
    </q-btn>

    <!-- MJ controls -->
    <div v-if="isMJ" class="mj-col">
      <q-btn flat round dense size="xs" icon="mdi-close" color="blue-grey-5" :aria-label="$t('game.combatPanel.removeName', { name: p.name })" @click.stop="onRemove">
        <q-tooltip>{{ $t('game.combatPanel.tooltipRemove') }}</q-tooltip>
      </q-btn>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { computed } from 'vue';
import { CombatStore } from 'src/stores/combat';
import { CampaignStore } from 'src/stores/campaign';
import { CharacterStore } from 'src/stores/character';
import type { CombatParticipantDto } from 'src/interfaces/api/combat/combatParticipantDto';
import { mediaUrl } from 'src/utils/mediaUrl';
import { avatarColor } from 'src/utils/avatarColor';
import { useCombatRules } from 'src/composables/useCombatRules';
import { Dialog } from 'quasar';
import ConfirmDeleteDialog from 'src/components/form/ConfirmDeleteDialog.vue';

const { t: $t } = useI18n();

const props = defineProps<{
  participant: CombatParticipantDto;
  /** Whose turn it is. */
  active: boolean;
  isMJ: boolean;
  /** Campaign setting: players see HP bars. */
  showHp: boolean;
  /** Ticked for a grouped damage / heal. */
  selected?: boolean;
}>();
const emit = defineEmits<{ 'edit-hp': [participant: CombatParticipantDto]; 'toggle-select': [participantId: string] }>();

const combatStore = CombatStore();
const campaignStore = CampaignStore();
const characterStore = CharacterStore();
const { participantHp, canEditHp, applyHp } = useCombatRules();

const p = computed(() => props.participant);
const canEdit = computed(() => canEditHp(p.value, props.isMJ));

function getCharacterImage(characterId: string): string | null {
  const character = characterStore.getCharacters.find((c) => c.id === characterId);
  if (!character?.mediaFileId) return null;
  return mediaUrl(character.mediaFileId, true);
}

function hpBarStyle(participant: CombatParticipantDto) {
  const hp = participantHp(participant);
  if (hp.max <= 0) return { width: '0%', background: '#555' };
  const pct = Math.max(0, Math.min(1, hp.current / hp.max));
  const r = Math.round(179 - pct * (179 - 125));
  const g = Math.round(38 + pct * (166 - 38));
  const b = Math.round(30 + pct * (63 - 30));
  return { width: `${Math.round(pct * 100)}%`, background: `rgb(${r}, ${g}, ${b})` };
}

// Confirmed first: the participant's initiative is lost (it would have to roll again).
function onRemove() {
  Dialog.create({
    component: ConfirmDeleteDialog,
    componentProps: {
      title: $t('game.combatPanel.removeDialog.title'),
      message: $t('game.combatPanel.removeDialog.msg', { name: p.value.name }),
      confirmLabel: $t('game.combatPanel.removeDialog.confirmBtn'),
    },
  }).onOk(() => {
    if (!campaignStore.currentCampaignId || !combatStore.session) return;
    void combatStore.removeParticipant(campaignStore.currentCampaignId, combatStore.session.id, p.value.id);
  });
}
</script>

<style scoped lang="scss">
@use './combat-dialog';

.participant-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-bottom: 1px solid rgba(99, 102, 241, 0.06);
  transition: background 150ms ease;

  &:hover {
    background: rgba(99, 102, 241, 0.04);
    .mj-col { opacity: 1; }
  }

  &--active {
    background: rgba(99, 102, 241, 0.10);
    border-left: 2px solid rgba(99, 102, 241, 0.60);
    padding-left: 10px;
    box-shadow: inset 0 0 16px rgba(99, 102, 241, 0.08);
  }
}

.turn-col {
  width: 16px;
  flex-shrink: 0;
  display: flex;
  justify-content: center;
}

.drag-handle {
  color: rgba(165, 180, 252, 0.35);
  cursor: grab;
}

.portrait-col { flex-shrink: 0; }

.select-col { flex-shrink: 0; margin: 0 -4px; }

.info-col { min-width: 0; }

.participant-name {
  font-size: 12px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #EEF2FF;
}

.hp-col {
  flex-shrink: 0;
  width: 64px;
}

.hp-bar-track {
  width: 100%;
  height: 4px;
  background: rgba(255, 255, 255, 0.07);
  border-radius: 3px;
  overflow: hidden;
}

.hp-bar-fill {
  height: 100%;
  border-radius: 3px;
  transition: width 350ms ease, background 350ms ease;
}

.hp-text {
  text-align: center;
  margin-top: 3px;
  white-space: nowrap;
}

.hp-val {
  font-size: 10px;
  color: rgba(165, 180, 252, 0.55);
}

.mj-col {
  display: flex;
  gap: 0;
  flex-shrink: 0;
  opacity: 0;
  transition: opacity 150ms ease;
}

.avatar-letter-sm {
  font-size: 0.82rem;
  font-weight: 700;
  color: #f0e4d2;
}
.hp-val-btn {
  border: none;
  background: transparent;
  font: inherit;
  padding: 0 2px;
  cursor: pointer;
  border-radius: 4px;
}
.hp-val-btn:focus-visible {
  outline: 2px solid #A5B4FC;
  outline-offset: 1px;
}
</style>
