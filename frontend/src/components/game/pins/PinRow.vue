<template>
  <li class="pp-pin" :class="{ 'pp-pin--hidden': !pin.isVisibleToPlayers }">
    <!-- Click = centre the map on the pin (on another level: go there first) -->
    <button
      type="button"
      class="pp-pin-main"
      :aria-label="isCurrentLevel
        ? t('game.pinsPanel.focusAria', { title: pin.title || t('game.pinsPanel.noTitle') })
        : t('game.pinsPanel.goToAria', { title: pin.title || t('game.pinsPanel.noTitle'), level: levelName })"
      @click="emit('open')"
    >
      <span class="pp-type" :class="'pp-type--' + pinKind(pin)">
        <q-icon :name="pinIcon(pin)" size="16px" />
      </span>
      <span class="pp-pin-text">
        <span class="pp-pin-name">{{ pin.title || t('game.pinsPanel.noTitle') }}</span>
        <span v-if="pin.isPickedUp || pin.triggerOnApproach || !pin.isVisibleToPlayers || pin.isPickupable" class="pp-tags">
          <span v-if="!pin.isVisibleToPlayers" class="pp-tag pp-tag--hidden">
            <q-icon name="mdi-eye-off-outline" size="12px" />{{ t('game.pinsPanel.tagHidden') }}
          </span>
          <span v-if="pin.triggerOnApproach" class="pp-tag pp-tag--approach">
            <q-icon name="mdi-motion-sensor" size="12px" />{{ t('game.pinsPanel.tagApproach') }}<template v-if="pin.triggerMaxCount"> · {{ pin.triggerMaxCount }}×</template>
          </span>
          <span v-if="pin.isPickedUp" class="pp-tag pp-tag--picked">
            <q-icon name="mdi-bag-personal-outline" size="12px" />{{ pin.pickedUpByCharacterName ? t('game.pinsPanel.tagPickedUpBy', { name: pin.pickedUpByCharacterName }) : t('game.pinsPanel.tagPickedUp') }}
          </span>
          <span v-else-if="pin.isPickupable" class="pp-tag">
            <q-icon name="mdi-hand-back-left-outline" size="12px" />{{ t('game.pinsPanel.tagPickable') }}
          </span>
        </span>
      </span>
    </button>

    <div class="pp-acts">
      <button type="button" class="pp-act" :aria-label="t('game.pinsPanel.read')" @click="emit('read')">
        <q-icon name="mdi-book-open-variant" size="16px" />
        <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ t('game.pinsPanel.read') }}</q-tooltip>
      </button>
      <template v-if="isMJ">
        <button
          type="button"
          class="pp-act"
          :class="{ 'pp-act--on': pin.isVisibleToPlayers }"
          :aria-label="pin.isVisibleToPlayers ? t('game.pinsPanel.tooltipHide') : t('game.pinsPanel.tooltipShow')"
          @click="onToggleVisibility(pin)"
        >
          <q-icon :name="pin.isVisibleToPlayers ? 'mdi-eye-outline' : 'mdi-eye-off-outline'" size="16px" />
          <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ pin.isVisibleToPlayers ? t('game.pinsPanel.tooltipHide') : t('game.pinsPanel.tooltipShow') }}</q-tooltip>
        </button>
        <button type="button" class="pp-act" :aria-label="t('common.tooltipEdit')" @click="emit('edit')">
          <q-icon name="mdi-pencil-outline" size="16px" />
          <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ t('common.tooltipEdit') }}</q-tooltip>
        </button>
        <button type="button" class="pp-act pp-act--danger" :aria-label="t('common.tooltipDelete')" @click="onDelete(pin)">
          <q-icon name="mdi-delete-outline" size="16px" />
          <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ t('common.tooltipDelete') }}</q-tooltip>
        </button>
      </template>
    </div>
  </li>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { useQuasar } from 'quasar';
import type { MapPinDto } from 'src/interfaces/api/map/mapPinDto';
import { MapPinStore } from 'src/stores/mapPin';
import ConfirmDeleteDialog from 'src/components/form/ConfirmDeleteDialog.vue';

/** A pin: click = go to it; read it; GM: show / hide, edit, delete. */
defineProps<{ pin: MapPinDto; levelName: string; isCurrentLevel: boolean; isMJ: boolean }>();
const emit = defineEmits<{ open: []; read: []; edit: [] }>();

const { t } = useI18n();
const $q = useQuasar();
const pinStore = MapPinStore();

function pinKind(pin: MapPinDto) {
  if (pin.type === 'PDF') return 'pdf';
  if (pin.type === 'Image') return 'image';
  return 'text';
}
function pinIcon(pin: MapPinDto) {
  if (pin.type === 'PDF') return 'mdi-file-pdf-box';
  if (pin.type === 'Image') return 'mdi-image-outline';
  return 'mdi-text-box-outline';
}

async function onToggleVisibility(pin: MapPinDto) {
  await pinStore.setVisibility(pin.id, pin.mapStageId, !pin.isVisibleToPlayers);
}

function onDelete(pin: MapPinDto) {
  $q.dialog({
    component: ConfirmDeleteDialog,
    componentProps: {
      title: t('game.pinsPanel.deleteTitle'),
      message: t('game.pinsPanel.deleteMsg', { title: pin.title || t('game.pinsPanel.noTitle') }),
      confirmLabel: t('game.pinsPanel.deleteBtn'),
    },
  }).onOk(() => { void pinStore.deletePin(pin.id, pin.mapStageId); });
}
</script>

<style scoped>
.pp-pin { position: relative; display: flex; align-items: center; border-radius: 4px; }
.pp-group:not(.pp-group--folder) .pp-pin { border: 1px solid var(--line-soft); background: rgba(4, 8, 15, 0.45); margin-bottom: 6px; border-radius: 6px; }
.pp-pin:hover { background: rgba(255, 255, 255, 0.03); }
.pp-pin-main {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 46px;
  padding: 6px 10px;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.pp-pin-main:focus-visible { outline: 2px solid var(--gold); outline-offset: -2px; border-radius: 4px; }
.pp-type {
  width: 30px;
  height: 30px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: #04080F;
  border: 2px solid var(--gold);
  color: var(--gold);
}
.pp-pin--hidden .pp-type { border-color: #9AA3B5; color: #9AA3B5; border-style: dashed; }
.pp-pin-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.pp-pin-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ink); }
.pp-pin--hidden .pp-pin-name { color: var(--ink-muted); }
.pp-tags { display: flex; flex-wrap: wrap; gap: 4px; }
.pp-tag {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 0 6px;
  border: 1px solid var(--line-soft);
  border-radius: 10px;
  color: var(--ink-muted);
  font-size: 0.6875rem;
  line-height: 18px;
}
.pp-tag--hidden { color: #C3CAD9; }
.pp-tag--approach { color: #FDBA74; border-color: rgba(251, 146, 60, 0.4); }
.pp-tag--picked { color: #86EFAC; border-color: rgba(74, 222, 128, 0.35); }
/* Row actions: on hover / keyboard focus */
.pp-acts {
  position: absolute;
  right: 6px;
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  gap: 2px;
  padding: 2px;
  border-radius: 4px;
  background: var(--night-1);
  box-shadow: -12px 0 12px var(--night-1);
  opacity: 0;
  pointer-events: none;
  transition: opacity var(--sg-quick) var(--sg-ease);
}
.pp-pin:hover .pp-acts, .pp-pin:focus-within .pp-acts { opacity: 1; pointer-events: auto; }
.pp-act {
  width: 28px;
  height: 28px;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: none;
  color: var(--ink-muted);
  cursor: pointer;
}
.pp-act:hover { color: var(--ink); background: var(--night-2); }
.pp-act--on { color: var(--gold); }
.pp-act--danger:hover { color: var(--danger); }
.pp-act:focus-visible { outline: 2px solid var(--gold); outline-offset: -2px; }
</style>
