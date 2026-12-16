<template>
  <!-- Portals -->
  <template v-for="portal in portals" :key="portal.id">
    <div
      class="sg-mapbtn sg-mapbtn--square stage-portal"
      :class="{
        'stage-portal--editable': isMJ && isPreparation,
        'stage-portal--dragging': draggingPortalId === portal.id,
      }"
      :style="{
        left: (pan.x + (draggingPortalId === portal.id && draggingPortalPos ? draggingPortalPos.posX : portal.posX) * scale) + 'px',
        top: (pan.y + (draggingPortalId === portal.id && draggingPortalPos ? draggingPortalPos.posY : portal.posY) * scale) + 'px',
      }"
      role="button"
      tabindex="0"
      :aria-label="portalName(portal)"
      @keydown.enter.prevent="emit('portalClick', portal)"
      @click.stop="emit('portalClick', portal)"
      @pointerdown.stop="isMJ && isPreparation ? emit('portalPointerDown', $event, portal) : undefined"
      @contextmenu.stop.prevent="isMJ ? emit('editPortal', portal) : undefined"
    >
      <q-icon :name="portal.icon || 'mdi-elevator'" size="17px" />
      <button
        v-if="isMJ && isPreparation"
        type="button"
        class="portal-delete"
        :aria-label="$t('game.portal.deleteBtn')"
        @pointerdown.stop
        @click.stop="emit('deletePortal', portal)"
      >
        <q-icon name="mdi-close" size="12px" />
      </button>
      <q-tooltip class="sg-pop">{{ portalName(portal) }}<br>{{ isMJ ? $t('game.portal.gmHint') : $t('game.portal.tooltipUse') }}</q-tooltip>
    </div>
  </template>

  <!-- Placing a portal: the whole map takes the click (the notice is in the top column of the page) -->
  <div v-if="addingPortal && isMJ" class="portal-placing" @click="emit('portalPlacementClick', $event)" />

  <!-- Portal creation / edition -->
  <q-dialog :model-value="portalDialog" persistent @update:model-value="emit('update:portalDialog', $event)">
    <div class="seuil-dialog seuil-dialog--narrow" role="dialog" :aria-labelledby="titleId">
      <SeuilDialogHead
        :title="editingPortal ? $t('game.portal.titleEdit') : $t('game.portal.titleCreate')"
        :subtitle="$t('game.portal.subtitle')"
        icon="mdi-stairs"
        :title-id="titleId"
        @close="emit('cancelPortalDialog')"
      />

      <div class="seuil-dialog-body">
        <q-input
          :model-value="portalForm.label"
          :label="$t('game.portal.labelInput')"
          outlined dense stack-label autofocus
          @update:model-value="emit('update:portalForm', { ...portalForm, label: String($event ?? '') })"
        >
          <template #prepend><q-icon name="mdi-tag-outline" size="18px" /></template>
        </q-input>

        <q-select
          :model-value="portalForm.targetStageId"
          :options="portalTargetOptions"
          option-value="id"
          option-label="label"
          emit-value map-options
          :label="$t('game.portal.targetStageLabel')"
          :hint="portalTargetOptions.length === 0 ? $t('game.portal.noTarget') : undefined"
          outlined dense stack-label
          popup-content-class="sg-pop"
          @update:model-value="emit('update:portalForm', { ...portalForm, targetStageId: String($event), returnPortalId: '' })"
        >
          <template #prepend><q-icon name="mdi-layers-outline" size="18px" /></template>
        </q-select>

        <q-select
          :model-value="portalForm.returnPortalId"
          :options="portalReturnOptions"
          option-value="id"
          option-label="label"
          emit-value map-options clearable
          :label="$t('game.portal.returnPortalLabel')"
          :hint="$t('game.portal.returnPortalHint')"
          outlined dense stack-label
          popup-content-class="sg-pop"
          :disable="!portalForm.targetStageId || portalReturnOptions.length === 0"
          @update:model-value="emit('update:portalForm', { ...portalForm, returnPortalId: String($event ?? '') })"
        >
          <template #prepend><q-icon name="mdi-arrow-u-left-top" size="18px" /></template>
        </q-select>

        <div>
          <p class="portal-field-label">{{ $t('game.portal.iconLabel') }}</p>
          <div class="portal-icons" role="radiogroup" :aria-label="$t('game.portal.iconLabel')">
            <button
              v-for="opt in portalIconOptions"
              :key="opt.value"
              type="button"
              role="radio"
              class="portal-icon"
              :class="{ 'portal-icon--on': portalForm.icon === opt.value }"
              :aria-checked="portalForm.icon === opt.value"
              :aria-label="iconLabel(opt)"
              @click="emit('update:portalForm', { ...portalForm, icon: opt.value })"
            >
              <q-icon :name="opt.value" size="20px" />
              <q-tooltip class="sg-pop" :delay="300">{{ iconLabel(opt) }}</q-tooltip>
            </button>
          </div>
        </div>
      </div>

      <div class="seuil-dialog-foot">
        <q-btn flat no-caps class="seuil-dialog-cancel" :label="$t('common.cancel')" @click="emit('cancelPortalDialog')" />
        <q-btn
          unelevated no-caps
          class="seuil-dialog-ok"
          :label="editingPortal ? $t('game.portal.editBtn') : $t('game.portal.createBtn')"
          :icon="editingPortal ? 'mdi-content-save-outline' : 'mdi-plus'"
          :disable="!portalForm.targetStageId || !portalForm.label"
          @click="emit('confirmCreatePortal')"
        />
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { onBeforeUnmount, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { StagePortalDto } from 'src/interfaces/api/map/stagePortalDto';
import { MapStore } from 'src/stores/map';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';

const { t } = useI18n();
const map = MapStore();
const titleId = `portal-${Math.random().toString(36).slice(2, 8)}`;

/** "Portal “Stairs” to Dungeon › Cave": what it is called and where it leads. */
function portalName(portal: StagePortalDto): string {
  let target = '';
  for (const m of map.maps) {
    const stage = m.stages?.find((s) => s.id === portal.targetStageId);
    if (stage) {
      target = stage.name && stage.name !== m.name ? `${m.name} › ${stage.name}` : (m.name ?? '');
      break;
    }
  }
  return t('game.portal.named', { name: portal.label || t('game.portal.unnamed'), target });
}

/** Icon name, translated (game.portal.icons.<mdi name>). */
function iconLabel(opt: { value: string }): string {
  return t(`game.portal.icons.${opt.value.replace(/^mdi-/, '')}`);
}

const props = defineProps<{
  portals: StagePortalDto[];
  isMJ: boolean;
  isPreparation: boolean;
  pan: { x: number; y: number };
  scale: number;
  addingPortal: boolean;
  portalDialog: boolean;
  editingPortal: StagePortalDto | null;
  draggingPortalId: string | null;
  draggingPortalPos: { posX: number; posY: number } | null;
  portalForm: {
    label: string;
    targetStageId: string;
    returnPortalId: string;
    icon: string;
    posX: number;
    posY: number;
    targetX: number;
    targetY: number;
  };
  portalTargetOptions: { id: string; label: string }[];
  portalReturnOptions: { id: string; label: string }[];
  portalIconOptions: { value: string; label: string }[];
}>();

// The window is `persistent` (Quasar only shakes it on Escape): Escape cancels by hand,
// unless a list of the window is open (Quasar closes that first).
function onEscapeKey(e: KeyboardEvent) {
  if (e.key !== 'Escape' || document.querySelector('.q-menu')) return;
  e.preventDefault();
  e.stopPropagation();
  emit('cancelPortalDialog');
}
watch(() => props.portalDialog, (isOpen) => {
  if (isOpen) window.addEventListener('keydown', onEscapeKey, true);
  else window.removeEventListener('keydown', onEscapeKey, true);
});
onBeforeUnmount(() => window.removeEventListener('keydown', onEscapeKey, true));

type PortalForm = {
  label: string;
  targetStageId: string;
  returnPortalId: string;
  icon: string;
  posX: number;
  posY: number;
  targetX: number;
  targetY: number;
};

const emit = defineEmits<{
  portalClick: [portal: StagePortalDto];
  portalPointerDown: [e: PointerEvent, portal: StagePortalDto];
  deletePortal: [portal: StagePortalDto];
  editPortal: [portal: StagePortalDto];
  portalPlacementClick: [e: MouseEvent];
  cancelAddPortal: [];
  cancelPortalDialog: [];
  confirmCreatePortal: [];
  'update:portalDialog': [v: boolean];
  'update:portalForm': [v: PortalForm];
}>();
</script>

<style scoped lang="scss">
/* ── Marker: .sg-mapbtn (seuil-game.css), blue square ─────── */
.stage-portal {
  --mb-c: #93B8F5;
  z-index: 500;

  &.stage-portal--editable { cursor: grab; }
  &.stage-portal--dragging {
    cursor: grabbing;
    transform: translate(-50%, -50%) scale(1.15);
  }
}
/* GM in "prepare": delete, shown on hover / focus */
.portal-delete {
  position: absolute;
  top: -9px;
  right: -9px;
  width: 18px;
  height: 18px;
  display: grid;
  place-items: center;
  padding: 0;
  border: 1.5px solid #F87171;
  border-radius: 50%;
  background: #04080F;
  color: #F87171;
  cursor: pointer;
  opacity: 0;
  transition: opacity var(--sg-quick) var(--sg-ease);
}
.stage-portal:hover .portal-delete,
.stage-portal:focus-within .portal-delete { opacity: 1; }
.portal-delete:hover { background: #B91C1C; color: #FFF; }

/* ── Placing: crosshair over the map ────────────────────── */
.portal-placing {
  position: absolute;
  inset: 0;
  z-index: 100;
  cursor: crosshair;
}

/* ── Window ─────────────────────────────────────────────── */
.portal-field-label { margin: 0 0 6px; font-size: 0.8125rem; color: var(--sd-ink-muted); }
.portal-icons { display: flex; flex-wrap: wrap; gap: 6px; }
.portal-icon {
  width: 40px;
  height: 40px;
  display: grid;
  place-items: center;
  padding: 0;
  border: 1px solid var(--sd-line-soft);
  border-radius: 6px;
  background: rgba(4, 8, 15, 0.6);
  color: var(--sd-ink-muted);
  cursor: pointer;
  transition: border-color 0.12s, color 0.12s;

  &:hover { color: var(--sd-ink); border-color: rgba(253, 200, 0, 0.45); }
  &.portal-icon--on { color: var(--sd-gold); border-color: var(--sd-gold); }
  &:focus-visible { outline: 2px solid var(--sd-gold); outline-offset: 2px; }
}
</style>
