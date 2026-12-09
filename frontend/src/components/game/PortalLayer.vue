<template>
  <!-- Portals -->
  <template v-for="portal in portals" :key="portal.id">
    <div
      class="stage-portal"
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
      <q-icon :name="portal.icon || 'mdi-elevator'" size="20px" color="white" />
      <q-btn
        v-if="isMJ && isPreparation"
        class="portal-delete-btn"
        flat round dense size="xs"
        icon="delete" color="negative"
        :aria-label="$t('game.portal.deleteBtn')"
        @click.stop="emit('deletePortal', portal)"
      />
      <q-tooltip>{{ portalName(portal) }}<br>{{ isMJ ? $t('game.portal.gmHint') : $t('game.portal.tooltipUse') }}</q-tooltip>
    </div>
  </template>

  <!-- Portal placement overlay -->
  <div v-if="addingPortal && isMJ" class="spawn-overlay" @click="emit('portalPlacementClick', $event)">
    <q-icon name="mdi-door-open" size="48px" color="cyan-4" class="q-mb-sm" />
    <div class="text-body2 text-cream">{{ $t('game.portal.placementText') }}</div>
    <q-btn flat dense :label="$t('common.cancel')" color="grey-5" class="q-mt-sm" @click.stop="emit('cancelAddPortal')" />
  </div>

  <!-- Portal creation dialog -->
  <q-dialog :model-value="portalDialog" @update:model-value="emit('update:portalDialog', $event)" persistent>
    <div class="portal-dialog">
      <div class="header-bar" />

      <div class="dialog-header">
        <div class="header-icon">
          <q-icon name="mdi-door-open" size="16px" />
        </div>
        <div class="header-title">{{ editingPortal ? $t('game.portal.titleEdit') : $t('game.portal.titleCreate') }}</div>
        <q-btn flat round dense icon="mdi-close" color="white" size="sm" @click="emit('cancelPortalDialog')" />
      </div>

      <div class="dialog-body">
        <q-input
          :model-value="portalForm.label"
          :label="$t('game.portal.labelInput')"
          outlined dense dark color="primary"
          class="dialog-input"
          @update:model-value="emit('update:portalForm', { ...portalForm, label: String($event) })"
        >
          <template #prepend>
            <q-icon name="mdi-tag-outline" color="primary" size="18px" />
          </template>
        </q-input>

        <q-select
          :model-value="portalForm.targetStageId"
          :options="portalTargetOptions"
          option-value="id"
          option-label="label"
          emit-value map-options
          :label="$t('game.portal.targetStageLabel')"
          outlined dense dark color="primary"
          class="dialog-input"
          @update:model-value="emit('update:portalForm', { ...portalForm, targetStageId: String($event), returnPortalId: '' })"
        >
          <template #prepend>
            <q-icon name="mdi-layers-outline" color="primary" size="18px" />
          </template>
        </q-select>

        <q-select
          :model-value="portalForm.returnPortalId"
          :options="portalReturnOptions"
          option-value="id"
          option-label="label"
          emit-value map-options clearable
          :label="$t('game.portal.returnPortalLabel')"
          :hint="$t('game.portal.returnPortalHint')"
          outlined dense dark color="primary"
          class="dialog-input"
          :disable="!portalForm.targetStageId || portalReturnOptions.length === 0"
          @update:model-value="emit('update:portalForm', { ...portalForm, returnPortalId: String($event ?? '') })"
        >
          <template #prepend>
            <q-icon name="mdi-arrow-u-left-top" color="primary" size="18px" />
          </template>
        </q-select>

        <q-select
          :model-value="portalForm.icon"
          :options="portalIconOptions"
          option-value="value"
          option-label="label"
          emit-value map-options
          :label="$t('game.portal.iconLabel')"
          outlined dense dark color="primary"
          class="dialog-input"
          @update:model-value="emit('update:portalForm', { ...portalForm, icon: String($event) })"
        >
          <template #prepend>
            <q-icon name="mdi-emoticon-outline" color="primary" size="18px" />
          </template>
          <template #option="scope">
            <q-item v-bind="scope.itemProps">
              <q-item-section avatar><q-icon :name="scope.opt.value" /></q-item-section>
              <q-item-section>{{ scope.opt.label }}</q-item-section>
            </q-item>
          </template>
        </q-select>
      </div>

      <div class="dialog-footer">
        <button class="btn-cancel" @click="emit('cancelPortalDialog')">{{ $t('common.cancel') }}</button>
        <q-btn
          :label="editingPortal ? $t('game.portal.editBtn') : $t('game.portal.createBtn')"
          :icon="editingPortal ? 'mdi-content-save-outline' : 'mdi-plus'"
          no-caps
          class="btn-submit"
          :disable="!portalForm.targetStageId || !portalForm.label"
          @click="emit('confirmCreatePortal')"
        />
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import type { StagePortalDto } from 'src/interfaces/api/map/stagePortalDto';
import { MapStore } from 'src/stores/map';

const { t } = useI18n();
const map = MapStore();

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

defineProps<{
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
/* ── Dialog ─────────────────────────────────────────────── */
.portal-dialog {
  width: 440px;
  max-width: 96vw;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  background: rgba(20, 17, 56, 0.82);
  backdrop-filter: blur(24px) saturate(1.5);
  -webkit-backdrop-filter: blur(24px) saturate(1.5);
  border: 1px solid rgba(167, 139, 250, 0.18);
  border-radius: 20px;
  box-shadow:
    0 24px 60px rgba(0, 0, 0, 0.42),
    0 0 0 1px rgba(255, 255, 255, 0.06),
    inset 0 1px 0 rgba(255, 255, 255, 0.08);
  overflow: hidden;
  color: #EEF2FF;
}

.header-bar {
  height: 3px;
  background: linear-gradient(90deg, #6366F1 0%, #A78BFA 55%, #F59E0B 100%);
  flex-shrink: 0;
}

.dialog-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 16px 20px;
  background: rgba(99, 102, 241, 0.08);
  border-bottom: 1px solid rgba(167, 139, 250, 0.12);
  flex-shrink: 0;
}

.header-icon {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: rgba(99, 102, 241, 0.15);
  border: 1px solid rgba(167, 139, 250, 0.20);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #A78BFA;
}

.header-title {
  flex: 1;
  font-family: 'Gloock', serif;
  font-size: 1rem;
  color: #EEF2FF;
}

.dialog-body {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.dialog-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: 14px 20px;
  border-top: 1px solid rgba(167, 139, 250, 0.10);
  flex-shrink: 0;
}

.btn-cancel {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 13px;
  color: rgba(165, 180, 252, 0.55);
  padding: 8px 12px;
  border-radius: 6px;
  transition: color 150ms, background 150ms;
  font-family: 'Inter', sans-serif;

  &:hover {
    color: rgba(165, 180, 252, 0.90);
    background: rgba(255, 255, 255, 0.05);
  }
}

.btn-submit {
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%) !important;
  color: #fff !important;
  font-size: 13px !important;
  font-weight: 600 !important;
  padding: 6px 20px !important;
  border-radius: 8px !important;
  box-shadow: 0 4px 14px rgba(99, 102, 241, 0.40) !important;

  &:hover:not([disabled]) {
    box-shadow: 0 6px 18px rgba(99, 102, 241, 0.55) !important;
    transform: translateY(-1px);
  }
}

.dialog-input {
  :deep(.q-field__control) {
    background: rgba(255, 255, 255, 0.05);
    border-radius: 8px;
  }
  :deep(.q-field--outlined .q-field__control:before) {
    border-color: rgba(167, 139, 250, 0.20);
    border-radius: 8px;
  }
  :deep(.q-field--outlined.q-field--focused .q-field__control:after) {
    border-color: rgba(99, 102, 241, 0.55);
    border-radius: 8px;
    box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.12);
  }
  :deep(.q-field__label) { color: rgba(165, 180, 252, 0.55); font-family: 'Inter', sans-serif; }
  :deep(.q-field__native), :deep(.q-field__input) { color: #EEF2FF; font-family: 'Inter', sans-serif; font-size: 14px; }
  :deep(.q-field__native::placeholder) { color: rgba(165, 180, 252, 0.28); }
  :deep(.q-field__bottom) { color: rgba(165, 180, 252, 0.40); font-family: 'Inter', sans-serif; font-size: 11px; }
  :deep(.q-select__dropdown-icon) { color: rgba(165, 180, 252, 0.45); }
}

/* ── GamePage overlays ───────────────────────────────────── */
.spawn-overlay {
  position: absolute;
  inset: 0;
  z-index: 100;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.55);
  cursor: crosshair;

  .text-cream { color: #f0e4d2; }
}

.stage-portal {
  position: absolute;
  transform: translate(-50%, -50%);
  z-index: 500;
  pointer-events: all;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  background: rgba(20, 20, 25, 0.75);
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 6px;
  padding: 6px 8px;
  backdrop-filter: blur(4px);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.6);

  .portal-delete-btn {
    opacity: 0;
    transition: opacity 120ms;
    position: absolute;
    top: -8px;
    right: -8px;
  }

  &.stage-portal--editable {
    cursor: grab;
    &:hover { border-color: rgba(255, 255, 255, 0.4); }
    &:hover .portal-delete-btn { opacity: 1; }
  }

  &.stage-portal--dragging {
    cursor: grabbing;
    border-color: rgba(255, 255, 255, 0.6);
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.8);
  }
}
</style>
