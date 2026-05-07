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
      @click.stop="emit('portalClick', portal)"
      @pointerdown.stop="isMJ && isPreparation ? emit('portalPointerDown', $event, portal) : undefined"
    >
      <q-icon :name="portal.icon || 'mdi-elevator'" size="20px" color="white" />
      <q-btn
        v-if="isMJ && isPreparation"
        class="portal-delete-btn"
        flat round dense size="xs"
        icon="delete" color="negative"
        @click.stop="emit('deletePortal', portal)"
      />
      <q-tooltip v-if="!isMJ">Emprunter ce portail</q-tooltip>
    </div>
  </template>

  <!-- Portal placement overlay -->
  <div v-if="addingPortal && isMJ" class="spawn-overlay" @click="emit('portalPlacementClick', $event)">
    <q-icon name="mdi-door-open" size="48px" color="cyan-4" class="q-mb-sm" />
    <div class="text-body2 text-cream">Cliquez sur la carte pour placer le portail</div>
    <q-btn flat dense label="Annuler" color="grey-5" class="q-mt-sm" @click.stop="emit('cancelAddPortal')" />
  </div>

  <!-- Portal creation dialog -->
  <q-dialog :model-value="portalDialog" @update:model-value="emit('update:portalDialog', $event)" persistent>
    <q-card style="min-width: 360px">
      <q-card-section class="text-h6">Nouveau portail</q-card-section>
      <q-card-section class="q-pt-none q-gutter-sm">
        <q-input
          :model-value="portalForm.label"
          label="Label *" dense outlined
          @update:model-value="emit('update:portalForm', { ...portalForm, label: String($event) })"
        />
        <q-select
          :model-value="portalForm.targetStageId"
          :options="portalTargetOptions"
          option-value="id"
          option-label="label"
          emit-value
          map-options
          label="Étage cible *"
          dense outlined
          @update:model-value="emit('update:portalForm', { ...portalForm, targetStageId: String($event), returnPortalId: '' })"
        />
        <q-select
          :model-value="portalForm.returnPortalId"
          :options="portalReturnOptions"
          option-value="id"
          option-label="label"
          emit-value
          map-options
          clearable
          label="Portail retour (optionnel)"
          hint="Si défini, arrive à ce portail. Sinon, spawn point de l'étage."
          dense outlined
          :disable="!portalForm.targetStageId || portalReturnOptions.length === 0"
          @update:model-value="emit('update:portalForm', { ...portalForm, returnPortalId: String($event ?? '') })"
        />
        <q-select
          :model-value="portalForm.icon"
          :options="portalIconOptions"
          option-value="value"
          option-label="label"
          emit-value
          map-options
          label="Icône"
          dense outlined
          @update:model-value="emit('update:portalForm', { ...portalForm, icon: String($event) })"
        >
          <template #option="scope">
            <q-item v-bind="scope.itemProps">
              <q-item-section avatar><q-icon :name="scope.opt.value" /></q-item-section>
              <q-item-section>{{ scope.opt.label }}</q-item-section>
            </q-item>
          </template>
        </q-select>
      </q-card-section>
      <q-card-actions align="right">
        <q-btn flat label="Annuler" v-close-popup />
        <q-btn
          color="primary" label="Créer"
          @click="emit('confirmCreatePortal')"
          :disable="!portalForm.targetStageId || !portalForm.label"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import type { StagePortalDto } from 'src/interfaces/api/map/stagePortalDto';

defineProps<{
  portals: StagePortalDto[];
  isMJ: boolean;
  isPreparation: boolean;
  pan: { x: number; y: number };
  scale: number;
  addingPortal: boolean;
  portalDialog: boolean;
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
  portalPlacementClick: [e: MouseEvent];
  cancelAddPortal: [];
  confirmCreatePortal: [];
  'update:portalDialog': [v: boolean];
  'update:portalForm': [v: PortalForm];
}>();
</script>

<style scoped lang="scss">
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
