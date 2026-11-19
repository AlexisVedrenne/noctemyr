<template>
  <div>
    <div class="row justify-between items-center q-mb-sm q-px-xs">
      <div class="inv-count">
        {{ items.length }} {{ t('game.characterSheet.invItem', items.length) }}
      </div>
      <q-btn v-if="canEdit" flat round dense icon="add" color="primary" @click="openAddDialog" />
    </div>

    <q-list separator>
      <q-item v-for="item in items" :key="item.id" dense>
        <q-item-section>
          <q-item-label class="row items-center q-gutter-xs">
            <span class="item-name">{{ item.name }}</span>
            <q-btn
              v-if="item.description || item.imageMediaFileId"
              flat round dense size="xs" icon="visibility" color="grey-5"
              @click="openItemViewer(item)"
            >
              <q-tooltip>{{ t('game.characterSheet.tooltipViewContent') }}</q-tooltip>
            </q-btn>
          </q-item-label>
        </q-item-section>

        <q-item-section side style="min-width: 80px">
          <div v-if="canEdit" class="row items-center q-gutter-xs">
            <q-btn flat round dense size="xs" icon="remove" @click="changeQty(item, -1)" :disable="item.quantity <= 1" />
            <span class="item-qty">{{ item.quantity }}</span>
            <q-btn flat round dense size="xs" icon="add" @click="changeQty(item, +1)" />
          </div>
          <span v-else class="item-qty">x{{ item.quantity }}</span>
        </q-item-section>

        <q-item-section v-if="canEdit" side>
          <div class="row items-center">
            <q-btn
              v-if="canGive"
              flat round dense size="xs" icon="mdi-account-arrow-right" color="grey-5"
              @click="give(item)"
            >
              <q-tooltip>{{ t('game.characterSheet.tooltipGive') }}</q-tooltip>
            </q-btn>
            <q-btn flat round dense size="xs" icon="delete" class="delete-btn" @click="confirmDeleteItem(item)">
              <q-tooltip>{{ t('character.item.delete') }}</q-tooltip>
            </q-btn>
          </div>
        </q-item-section>
      </q-item>

      <q-item v-if="items.length === 0">
        <q-item-section class="text-center q-py-lg">
          <q-icon name="mdi-bag-personal-outline" size="40px" color="grey-7" class="q-mb-sm self-center" />
          <div class="empty-text">{{ t('game.characterSheet.invEmpty') }}</div>
        </q-item-section>
      </q-item>
    </q-list>

    <!-- Add item -->
    <q-dialog v-model="addDialogOpen">
      <div class="sub-dialog">
        <div class="header-bar" />
        <div class="dialog-header">
          <div class="header-icon">
            <q-icon name="mdi-plus" size="16px" color="primary" />
          </div>
          <div class="header-title">{{ t('game.characterSheet.itemDialog.titleAdd') }}</div>
          <q-btn flat round dense icon="close" color="grey-5" size="sm" @click="addDialogOpen = false" />
        </div>
        <div class="dialog-body">
          <q-input v-model="form.name" :label="t('game.characterSheet.itemDialog.nameLabel')" outlined dense dark color="primary" class="dialog-input" />
          <q-input v-model="form.description" :label="t('game.characterSheet.itemDialog.descLabel')" outlined dark color="primary" autogrow type="textarea" class="dialog-input" />
          <q-input v-model.number="form.quantity" :label="t('game.characterSheet.itemDialog.qtyLabel')" outlined dense dark color="primary" type="number" min="1" class="dialog-input" />
        </div>
        <div class="dialog-footer">
          <button class="btn-cancel" @click="addDialogOpen = false">{{ t('common.cancel') }}</button>
          <q-btn class="btn-submit" no-caps :label="t('game.characterSheet.itemDialog.addBtn')" :disable="!form.name.trim()" @click="submitItem" />
        </div>
      </div>
    </q-dialog>

    <MapPinViewer v-model="itemViewerOpen" :pin="syntheticPin" />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQuasar } from 'quasar';
import type { InventoryItemDto } from 'src/interfaces/api/inventory/inventoryItemDto';
import type { MapPinDto } from 'src/interfaces/api/map/mapPinDto';
import { InventoryStore } from 'src/stores/inventory';
import { useGiveMode } from 'src/composables/useGiveMode';
import { itemToMapPin } from 'src/game-systems/inventoryUtils';
import MapPinViewer from '../MapPinViewer.vue';

/**
 * Character inventory: add, quantity, delete, view content. "Give" starts the give mode on the
 * map (click the receiving token) and emits `give-started` so the sheet can close.
 */
const props = defineProps<{ characterId: string; canEdit: boolean; canGive: boolean }>();
const emit = defineEmits<{ 'give-started': [] }>();

const { t } = useI18n();
const $q = useQuasar();
const inventoryStore = InventoryStore();
const { startGive } = useGiveMode();

const items = computed<InventoryItemDto[]>(() => inventoryStore.items[props.characterId] ?? []);

onMounted(() => {
  void inventoryStore.fetchInventory(props.characterId);
});

// ── Add ────────────────────────────────────────────────────
const addDialogOpen = ref(false);
const form = ref({ name: '', description: '', quantity: 1 });

function openAddDialog() {
  form.value = { name: '', description: '', quantity: 1 };
  addDialogOpen.value = true;
}

async function submitItem() {
  if (!form.value.name.trim()) return;
  await inventoryStore.addItem(props.characterId, {
    name: form.value.name,
    quantity: form.value.quantity,
    ...(form.value.description ? { description: form.value.description } : {}),
  });
  addDialogOpen.value = false;
}

// ── Quantity / delete / give ───────────────────────────────
async function changeQty(item: InventoryItemDto, delta: number) {
  const newQty = item.quantity + delta;
  if (newQty < 1) return;
  await inventoryStore.updateItem(props.characterId, item.id, {
    name: item.name,
    quantity: newQty,
    ...(item.description ? { description: item.description } : {}),
  });
}

function confirmDeleteItem(item: InventoryItemDto) {
  $q.dialog({
    title: t('game.characterSheet.deleteItem.title'),
    message: t('game.characterSheet.deleteItem.msg', { name: item.name }),
    cancel: { flat: true, label: t('common.cancel') },
    ok: { flat: true, color: 'negative', label: t('game.characterSheet.deleteItem.confirmBtn') },
  }).onOk(() => {
    void inventoryStore.deleteItem(props.characterId, item.id);
  });
}

function give(item: InventoryItemDto) {
  startGive({ itemId: item.id, itemName: item.name, sourceCharacterId: props.characterId });
  emit('give-started');
}

// ── View content (description / image) ────────────────────
const itemViewerOpen = ref(false);
const viewingItem = ref<InventoryItemDto | null>(null);

function openItemViewer(item: InventoryItemDto) {
  viewingItem.value = item;
  itemViewerOpen.value = true;
}

const syntheticPin = computed<MapPinDto | null>(() =>
  viewingItem.value ? itemToMapPin(viewingItem.value) : null,
);
</script>

<style scoped>
/* ═══ Gradient bar signature ═══ */
.header-bar {
  height: 3px;
  background: linear-gradient(90deg, #6366F1 0%, #A78BFA 55%, #F59E0B 100%);
  flex-shrink: 0;
}

/* ═══ Dialog header standard ═══ */
.dialog-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px 18px;
  background: rgba(99, 102, 241, 0.08);
  border-bottom: 1px solid rgba(167, 139, 250, 0.12);
  flex-shrink: 0;
  cursor: grab;
  user-select: none;
}
.dialog-header:active { cursor: grabbing; }
.header-icon {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: rgba(99, 102, 241, 0.15);
  border: 1px solid rgba(167, 139, 250, 0.20);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  flex-shrink: 0;
}
.header-title {
  font-family: 'Gloock', serif;
  font-size: 1rem;
  color: #EEF2FF;
  line-height: 1.2;
}
:deep(.q-item) { color: #EEF2FF; }
:deep(.q-item__label) { color: #EEF2FF; }
:deep(.q-separator) { background: rgba(167, 139, 250, 0.10); }

/* ═══ Inventory ═══ */
.inv-count {
  font-size: 13px;
  color: rgba(165, 180, 252, 0.55);
  font-family: 'Inter', sans-serif;
}
.item-name {
  color: #EEF2FF;
  font-size: 13px;
}
.item-qty {
  font-size: 12px;
  font-weight: 600;
  color: rgba(165, 180, 252, 0.70);
}
.empty-text {
  color: rgba(165, 180, 252, 0.40);
  font-size: 12px;
}
.delete-btn {
  color: rgba(165, 180, 252, 0.25) !important;
  transition: color 150ms;
}
.delete-btn:hover {
  color: #F87171 !important;
}

/* ═══ Sub-dialogs ═══ */
.sub-dialog {
  width: 400px;
  max-width: 95vw;
  display: flex;
  flex-direction: column;
  background: rgba(20, 17, 56, 0.90);
  backdrop-filter: blur(24px) saturate(1.5);
  -webkit-backdrop-filter: blur(24px) saturate(1.5);
  border: 1px solid rgba(167, 139, 250, 0.18);
  border-radius: 16px;
  box-shadow:
    0 24px 60px rgba(0, 0, 0, 0.42),
    0 0 0 1px rgba(255, 255, 255, 0.06);
  overflow: hidden;
  color: #EEF2FF;
}
.dialog-body {
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.dialog-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: 12px 20px;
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
}
.btn-cancel:hover {
  color: rgba(165, 180, 252, 0.90);
  background: rgba(255, 255, 255, 0.05);
}
.btn-submit {
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%) !important;
  color: #fff !important;
  font-size: 13px !important;
  font-weight: 600 !important;
  padding: 6px 20px !important;
  border-radius: 8px !important;
  box-shadow: 0 4px 14px rgba(99, 102, 241, 0.40) !important;
}
.btn-submit:hover:not([disabled]) {
  box-shadow: 0 6px 18px rgba(99, 102, 241, 0.55) !important;
  transform: translateY(-1px);
}

/* ═══ q-input dark overrides ═══ */
.dialog-input :deep(.q-field__control) {
  background: rgba(255, 255, 255, 0.05);
  border-radius: 8px;
}
.dialog-input :deep(.q-field--outlined .q-field__control:before) {
  border-color: rgba(167, 139, 250, 0.20);
  border-radius: 8px;
}
.dialog-input :deep(.q-field--outlined.q-field--focused .q-field__control:after) {
  border-color: rgba(99, 102, 241, 0.55);
  border-radius: 8px;
  box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.12);
}
.dialog-input :deep(.q-field__label) {
  color: rgba(165, 180, 252, 0.55);
  font-family: 'Inter', sans-serif;
}
.dialog-input :deep(.q-field__native),
.dialog-input :deep(.q-field__input) {
  color: #EEF2FF;
  font-family: 'Inter', sans-serif;
  font-size: 14px;
}
.dialog-input :deep(.q-field__native::placeholder) {
  color: rgba(165, 180, 252, 0.28);
}
.dialog-input :deep(.q-select__dropdown-icon) {
  color: rgba(165, 180, 252, 0.45);
}
/* Title takes the free space: the close button sits on the right. */
.sub-dialog .header-title { flex: 1; }
</style>
