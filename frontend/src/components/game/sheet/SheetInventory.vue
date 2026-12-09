<template>
  <div>
    <div class="row justify-between items-center q-mb-sm q-px-xs">
      <div class="inv-count">
        {{ items.length }} {{ t('game.characterSheet.invItem', items.length) }}
      </div>
      <q-btn
        v-if="canEdit"
        flat round dense icon="add" color="primary"
        :aria-label="t('game.characterSheet.addItem')"
        @click="openAddDialog"
      >
        <q-tooltip>{{ t('game.characterSheet.addItem') }}</q-tooltip>
      </q-btn>
    </div>

    <q-list separator>
      <q-item v-for="item in items" :key="item.id" dense>
        <q-item-section>
          <q-item-label class="row items-center no-wrap q-gutter-xs">
            <span class="item-name">{{ item.name }}</span>
            <q-btn
              v-if="item.description || item.imageMediaFileId"
              flat round dense size="sm" icon="visibility" class="item-btn"
              :aria-label="t('game.characterSheet.viewItem', { name: item.name })"
              @click="openItemViewer(item)"
            >
              <q-tooltip>{{ t('game.characterSheet.tooltipViewContent') }}</q-tooltip>
            </q-btn>
          </q-item-label>
        </q-item-section>

        <q-item-section side style="min-width: 92px">
          <div v-if="canEdit" class="row items-center no-wrap q-gutter-xs">
            <q-btn
              flat round dense size="sm" icon="remove" class="item-btn"
              :aria-label="t('game.characterSheet.qtyLess', { name: item.name })"
              :disable="item.quantity <= 1"
              @click="changeQty(item, -1)"
            />
            <span class="item-qty" :aria-label="t('game.characterSheet.qtyOf', { name: item.name, n: item.quantity })">{{ item.quantity }}</span>
            <q-btn
              flat round dense size="sm" icon="add" class="item-btn"
              :aria-label="t('game.characterSheet.qtyMore', { name: item.name })"
              @click="changeQty(item, +1)"
            />
          </div>
          <span v-else class="item-qty">x{{ item.quantity }}</span>
        </q-item-section>

        <q-item-section v-if="canEdit" side>
          <div class="row items-center no-wrap">
            <q-btn
              v-if="canGive"
              flat round dense size="sm" icon="mdi-account-arrow-right" class="item-btn"
              :aria-label="t('game.characterSheet.giveItem', { name: item.name })"
              @click="give(item)"
            >
              <q-tooltip>{{ t('game.characterSheet.tooltipGive') }}</q-tooltip>
            </q-btn>
            <q-btn
              flat round dense size="sm" icon="delete" class="item-btn delete-btn"
              :aria-label="t('game.characterSheet.deleteItemBtn', { name: item.name })"
              @click="confirmDeleteItem(item)"
            >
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

    <!-- Add item (Escape closes: not persistent) -->
    <q-dialog v-model="addDialogOpen">
      <div class="sub-dialog">
        <div class="header-bar" />
        <div class="dialog-header">
          <div class="header-icon">
            <q-icon name="mdi-plus" size="16px" color="primary" />
          </div>
          <div class="header-title">{{ t('game.characterSheet.itemDialog.titleAdd') }}</div>
          <q-btn flat round dense icon="close" color="grey-5" size="sm" :aria-label="t('common.close')" @click="addDialogOpen = false" />
        </div>
        <q-form @submit="submitItem">
          <div class="dialog-body">
            <q-input
              v-model="form.name"
              :label="t('game.characterSheet.itemDialog.nameLabel')"
              outlined dense dark color="primary" autofocus class="dialog-input"
              :rules="[(v) => !!v?.trim() || t('common.required')]"
            />
            <q-input v-model="form.description" :label="t('game.characterSheet.itemDialog.descLabel')" outlined dark color="primary" autogrow type="textarea" class="dialog-input" />
            <q-input
              v-model.number="form.quantity"
              :label="t('game.characterSheet.itemDialog.qtyLabel')"
              outlined dense dark color="primary" type="number" min="1" class="dialog-input"
              :rules="[(v) => (Number.isInteger(v) && v >= 1) || t('game.characterSheet.itemDialog.qtyMin')]"
            />
          </div>
          <div v-if="addError" class="dialog-error" role="alert">
            <q-icon name="mdi-alert-circle-outline" size="16px" />
            <span>{{ addError }}</span>
          </div>
          <div class="dialog-footer">
            <button type="button" class="btn-cancel" @click="addDialogOpen = false">{{ t('common.cancel') }}</button>
            <q-btn type="submit" class="btn-submit" no-caps :label="t('game.characterSheet.itemDialog.addBtn')" :loading="adding" />
          </div>
        </q-form>
      </div>
    </q-dialog>

    <MapPinViewer v-model="itemViewerOpen" :pin="syntheticPin" />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQuasar } from 'quasar';
import type { InventoryItemDto } from 'src/interfaces/api/inventory/inventoryItemDto';
import type { MapPinDto } from 'src/interfaces/api/map/mapPinDto';
import { InventoryStore, inventoryKey, type InventoryRef } from 'src/stores/inventory';
import { useGiveMode } from 'src/composables/useGiveMode';
import { itemToMapPin } from 'src/game-systems/inventoryUtils';
import { apiErrorMessage } from 'src/plugin/apiError';
import ConfirmDeleteDialog from 'src/components/form/ConfirmDeleteDialog.vue';
import MapPinViewer from '../MapPinViewer.vue';

/**
 * An inventory (the character's, or one token's own): add, quantity, delete, view content.
 * "Give" asks how many when there are several, then starts the give mode on the map (click the
 * receiving token) and emits `give-started` so the sheet can close.
 */
const props = defineProps<{ inventory: InventoryRef; canEdit: boolean; canGive: boolean }>();
const emit = defineEmits<{ 'give-started': [] }>();

const { t } = useI18n();
const $q = useQuasar();
const inventoryStore = InventoryStore();
const { startGive } = useGiveMode();

const key = computed(() => inventoryKey(props.inventory));
const items = computed<InventoryItemDto[]>(() => inventoryStore.items[key.value] ?? []);

// Loaded on show, and again when it was dropped (the character's sharing mode changed).
watch(
  () => [key.value, inventoryStore.items[key.value] === undefined] as const,
  ([, missing]) => { if (missing) void inventoryStore.fetchInventory(props.inventory); },
  { immediate: true },
);

// ── Add ────────────────────────────────────────────────────
const addDialogOpen = ref(false);
const adding = ref(false);
const addError = ref('');
const form = ref({ name: '', description: '', quantity: 1 });

function openAddDialog() {
  form.value = { name: '', description: '', quantity: 1 };
  addError.value = '';
  addDialogOpen.value = true;
}

/** Adds; a refusal or a failure stays in the dialog with what was typed. */
async function submitItem() {
  addError.value = '';
  adding.value = true;
  try {
    await inventoryStore.addItem(props.inventory, {
      name: form.value.name.trim(),
      quantity: form.value.quantity,
      ...(form.value.description ? { description: form.value.description } : {}),
    });
    addDialogOpen.value = false;
  } catch (e: unknown) {
    addError.value = apiErrorMessage(e);
  } finally {
    adding.value = false;
  }
}

// ── Quantity / delete / give ───────────────────────────────
async function changeQty(item: InventoryItemDto, delta: number) {
  const newQty = item.quantity + delta;
  if (newQty < 1) return;
  await inventoryStore.updateItem(props.inventory, item.id, {
    name: item.name,
    quantity: newQty,
    ...(item.description ? { description: item.description } : {}),
  });
}

function confirmDeleteItem(item: InventoryItemDto) {
  $q.dialog({
    component: ConfirmDeleteDialog,
    componentProps: {
      title: t('game.characterSheet.deleteItem.title'),
      message: t('game.characterSheet.deleteItem.msg', { name: item.name }),
      confirmLabel: t('game.characterSheet.deleteItem.confirmBtn'),
    },
  }).onOk(() => {
    void inventoryStore.deleteItem(props.inventory, item.id);
  });
}

function give(item: InventoryItemDto) {
  const start = (quantity: number) => {
    startGive({ itemId: item.id, itemName: item.name, quantity, source: props.inventory });
    emit('give-started');
  };
  if (item.quantity <= 1) { start(1); return; }
  $q.dialog({
    title: t('game.characterSheet.giveDialog.title', { name: item.name }),
    message: t('game.characterSheet.giveDialog.qtyQuestion', { n: item.quantity }),
    prompt: {
      model: String(item.quantity),
      type: 'number',
      isValid: (v: string) => Number.isInteger(Number(v)) && Number(v) >= 1 && Number(v) <= item.quantity,
      min: 1,
      max: item.quantity,
      label: t('game.characterSheet.giveDialog.qtyLabel'),
    },
    cancel: { flat: true, noCaps: true, label: t('common.cancel') },
    ok: { noCaps: true, label: t('game.characterSheet.giveDialog.giveBtn') },
  }).onOk((v: string) => start(Number(v)));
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
  color: rgba(199, 210, 254, 0.80);
  font-family: 'Inter', sans-serif;
}
.item-name {
  color: #EEF2FF;
  font-size: 13px;
}
.item-qty {
  font-size: 12px;
  font-weight: 600;
  color: #C7D2FE;
  min-width: 18px;
  text-align: center;
}
.empty-text {
  color: rgba(199, 210, 254, 0.75);
  font-size: 12px;
}
.item-btn {
  color: #A5B4FC !important;
}
.delete-btn {
  color: #FCA5A5 !important;
  transition: color 150ms;
}
.dialog-error {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 18px 12px;
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px solid rgba(248, 113, 113, 0.45);
  background: rgba(127, 29, 29, 0.35);
  color: #FECACA;
  font-size: 13px;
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
