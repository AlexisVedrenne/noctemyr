<template>
  <div class="iv">
    <div class="iv-top">
      <span class="iv-count">{{ items.length }} {{ t('game.characterSheet.invItem', items.length) }}</span>
      <q-btn v-if="canEdit" flat dense no-caps icon="mdi-plus" :label="t('game.characterSheet.addItem')" class="iv-add" @click="openItemDialog(null)" />
    </div>

    <ul v-if="items.length" class="iv-list">
      <li v-for="item in items" :key="item.id" class="iv-row" :class="{ 'iv-row--open': openId === item.id }">
        <div class="iv-thumb" aria-hidden="true">
          <img v-if="item.imageMediaFileId" :src="mediaUrl(item.imageMediaFileId, true)" alt="" />
          <q-icon v-else name="mdi-treasure-chest-outline" size="18px" />
        </div>

        <!-- Name: unfolds the description, if any -->
        <button
          v-if="item.description"
          type="button"
          class="iv-name iv-name--toggle"
          :aria-expanded="openId === item.id"
          @click="openId = openId === item.id ? null : item.id"
        >
          <span class="iv-name-text">{{ item.name }}</span>
          <q-icon name="mdi-chevron-down" size="16px" class="iv-chevron" />
        </button>
        <span v-else class="iv-name"><span class="iv-name-text">{{ item.name }}</span></span>

        <div class="iv-qty">
          <template v-if="canEdit">
            <button type="button" class="iv-step" :aria-label="t('game.characterSheet.qtyLess', { name: item.name })" :disabled="item.quantity <= 1" @click="changeQty(item, -1)">
              <q-icon name="mdi-minus" size="14px" />
            </button>
            <span class="iv-qty-n" :aria-label="t('game.characterSheet.qtyOf', { name: item.name, n: item.quantity })">{{ item.quantity }}</span>
            <button type="button" class="iv-step" :aria-label="t('game.characterSheet.qtyMore', { name: item.name })" @click="changeQty(item, +1)">
              <q-icon name="mdi-plus" size="14px" />
            </button>
          </template>
          <span v-else class="iv-qty-n">×{{ item.quantity }}</span>
        </div>

        <!-- Actions: on hover / focus (always shown on touch screens) -->
        <div class="iv-actions">
          <button v-if="item.imageMediaFileId" type="button" class="iv-act" :aria-label="t('game.characterSheet.viewItem', { name: item.name })" @click="openItemViewer(item)">
            <q-icon name="mdi-eye-outline" size="16px" />
            <q-tooltip class="sg-pop">{{ t('game.characterSheet.tooltipViewContent') }}</q-tooltip>
          </button>
          <template v-if="canEdit">
            <button type="button" class="iv-act" :aria-label="t('game.characterSheet.editItemBtn', { name: item.name })" @click="openItemDialog(item)">
              <q-icon name="mdi-pencil-outline" size="16px" />
              <q-tooltip class="sg-pop">{{ t('game.characterSheet.editItem') }}</q-tooltip>
            </button>
            <button v-if="canGive" type="button" class="iv-act" :aria-label="t('game.characterSheet.giveItem', { name: item.name })" @click="give(item)">
              <q-icon name="mdi-account-arrow-right-outline" size="16px" />
              <q-tooltip class="sg-pop">{{ t('game.characterSheet.tooltipGive') }}</q-tooltip>
            </button>
            <button type="button" class="iv-act iv-act--danger" :aria-label="t('game.characterSheet.deleteItemBtn', { name: item.name })" @click="confirmDeleteItem(item)">
              <q-icon name="mdi-delete-outline" size="16px" />
              <q-tooltip class="sg-pop">{{ t('character.item.delete') }}</q-tooltip>
            </button>
          </template>
        </div>

        <p v-if="item.description && openId === item.id" class="iv-desc">{{ item.description }}</p>
      </li>
    </ul>

    <div v-else class="iv-empty">
      <q-icon name="mdi-bag-personal-outline" size="36px" />
      <p>{{ t('game.characterSheet.invEmpty') }}</p>
    </div>

    <!-- Add / edit an object (Escape closes: not persistent) -->
    <q-dialog v-model="itemDialogOpen">
      <div class="seuil-dialog seuil-dialog--narrow" role="dialog" :aria-labelledby="itemTitleId">
        <SeuilDialogHead
          :title="editing ? t('game.characterSheet.itemDialog.titleEdit') : t('game.characterSheet.itemDialog.titleAdd')"
          :subtitle="editing?.name ?? null"
          :title-id="itemTitleId"
          :icon="editing ? 'mdi-pencil-outline' : 'mdi-treasure-chest-outline'"
          @close="itemDialogOpen = false"
        />
        <q-form class="seuil-dialog-form" @submit="submitItem">
          <div class="seuil-dialog-body">
            <q-input
              v-model="form.name"
              :label="t('game.characterSheet.itemDialog.nameLabel')"
              outlined dense dark color="primary" autofocus maxlength="200"
              :rules="[(v) => !!v?.trim() || t('common.required')]"
              hide-bottom-space
            />
            <q-input v-model="form.description" :label="t('game.characterSheet.itemDialog.descLabel')" outlined dark color="primary" autogrow type="textarea" />
            <q-input
              v-model.number="form.quantity"
              :label="t('game.characterSheet.itemDialog.qtyLabel')"
              outlined dense dark color="primary" type="number" min="1"
              :rules="[(v) => (Number.isInteger(v) && v >= 1) || t('game.characterSheet.itemDialog.qtyMin')]"
              hide-bottom-space
            />
            <div v-if="itemError" class="dialog-error" role="alert">
              <q-icon name="mdi-alert-circle-outline" size="16px" />
              <span>{{ itemError }}</span>
            </div>
          </div>
          <div class="seuil-dialog-foot">
            <q-btn flat no-caps class="seuil-dialog-cancel" :label="t('common.cancel')" @click="itemDialogOpen = false" />
            <q-btn
              type="submit" unelevated no-caps class="seuil-dialog-ok"
              :label="editing ? t('common.save') : t('game.characterSheet.itemDialog.addBtn')"
              :loading="saving"
            />
          </div>
        </q-form>
      </div>
    </q-dialog>

    <!-- How many to give, when there are several -->
    <q-dialog v-model="giveDialogOpen">
      <div class="seuil-dialog seuil-dialog--narrow" role="dialog" :aria-labelledby="giveTitleId">
        <SeuilDialogHead
          :title="t('game.characterSheet.giveDialog.title', { name: givingItem?.name ?? '' })"
          :subtitle="t('game.characterSheet.giveDialog.qtyQuestion', { n: givingItem?.quantity ?? 0 })"
          :title-id="giveTitleId"
          icon="mdi-account-arrow-right-outline"
          @close="giveDialogOpen = false"
        />
        <q-form class="seuil-dialog-form" @submit="confirmGive">
          <div class="seuil-dialog-body">
            <q-input
              v-model.number="giveQty"
              :label="t('game.characterSheet.giveDialog.qtyLabel')"
              outlined dense dark color="primary" type="number" min="1" :max="givingItem?.quantity ?? 1" autofocus
              :rules="[(v) => (Number.isInteger(v) && v >= 1 && v <= (givingItem?.quantity ?? 1)) || t('game.characterSheet.giveDialog.qtyRange', { n: givingItem?.quantity ?? 1 })]"
              hide-bottom-space
            />
            <p class="seuil-dialog-hint">{{ t('game.characterSheet.giveDialog.hint') }}</p>
          </div>
          <div class="seuil-dialog-foot">
            <q-btn flat no-caps class="seuil-dialog-cancel" :label="t('common.cancel')" @click="giveDialogOpen = false" />
            <q-btn type="submit" unelevated no-caps class="seuil-dialog-ok" icon="mdi-target" :label="t('game.characterSheet.giveDialog.giveBtn')" />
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
import { useGiveMode } from 'src/composables/map/useGiveMode';
import { itemToMapPin } from 'src/game-systems/inventoryUtils';
import { apiErrorMessage } from 'src/plugin/apiError';
import { mediaUrl } from 'src/utils/mediaUrl';
import ConfirmDeleteDialog from 'src/components/form/ConfirmDeleteDialog.vue';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';
import MapPinViewer from '../pins/MapPinViewer.vue';

/**
 * An inventory (the character's, or one token's own): add, edit, quantity, delete, view content.
 * "Give" asks how many when there are several, then starts the give mode on the map (click the
 * receiving token) and emits `give-started` so the sheet can close.
 */
const props = defineProps<{ inventory: InventoryRef; canEdit: boolean; canGive: boolean }>();
const emit = defineEmits<{ 'give-started': [] }>();

const { t } = useI18n();
const $q = useQuasar();
const inventoryStore = InventoryStore();
const { startGive } = useGiveMode();
const uid = Math.random().toString(36).slice(2, 8);
const itemTitleId = `item-${uid}`;
const giveTitleId = `give-${uid}`;

const key = computed(() => inventoryKey(props.inventory));
const items = computed<InventoryItemDto[]>(() => inventoryStore.items[key.value] ?? []);
/** Object whose description is unfolded. */
const openId = ref<string | null>(null);

// Loaded on show, and again when it was dropped (the character's sharing mode changed).
watch(
  () => [key.value, inventoryStore.items[key.value] === undefined] as const,
  ([, missing]) => { if (missing) void inventoryStore.fetchInventory(props.inventory); },
  { immediate: true },
);

/** What the server keeps of an object on save: image and source pin always sent (absent = removed). */
function payloadOf(item: InventoryItemDto, changes: { name?: string; description?: string; quantity?: number }) {
  const description = changes.description ?? item.description ?? '';
  return {
    name: changes.name ?? item.name,
    quantity: changes.quantity ?? item.quantity,
    ...(description ? { description } : {}),
    ...(item.imageMediaFileId ? { imageMediaFileId: item.imageMediaFileId } : {}),
    ...(item.sourcePinId ? { sourcePinId: item.sourcePinId } : {}),
  };
}

// ── Add / edit ─────────────────────────────────────────────
const itemDialogOpen = ref(false);
const editing = ref<InventoryItemDto | null>(null);
const saving = ref(false);
const itemError = ref('');
const form = ref({ name: '', description: '', quantity: 1 });

function openItemDialog(item: InventoryItemDto | null) {
  editing.value = item;
  form.value = item
    ? { name: item.name, description: item.description ?? '', quantity: item.quantity }
    : { name: '', description: '', quantity: 1 };
  itemError.value = '';
  itemDialogOpen.value = true;
}

/** Adds or saves; a refusal or a failure stays in the dialog with what was typed. */
async function submitItem() {
  itemError.value = '';
  saving.value = true;
  const changes = { name: form.value.name.trim(), description: form.value.description.trim(), quantity: form.value.quantity };
  try {
    if (editing.value) {
      await inventoryStore.saveItem(props.inventory, editing.value.id, payloadOf(editing.value, changes));
    } else {
      await inventoryStore.addItem(props.inventory, {
        name: changes.name,
        quantity: changes.quantity,
        ...(changes.description ? { description: changes.description } : {}),
      });
    }
    itemDialogOpen.value = false;
  } catch (e: unknown) {
    itemError.value = apiErrorMessage(e);
  } finally {
    saving.value = false;
  }
}

// ── Quantity / delete / give ───────────────────────────────
async function changeQty(item: InventoryItemDto, delta: number) {
  const quantity = item.quantity + delta;
  if (quantity < 1) return;
  await inventoryStore.updateItem(props.inventory, item.id, payloadOf(item, { quantity }));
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

const giveDialogOpen = ref(false);
const givingItem = ref<InventoryItemDto | null>(null);
const giveQty = ref(1);

function startGiving(item: InventoryItemDto, quantity: number) {
  startGive({ itemId: item.id, itemName: item.name, quantity, source: props.inventory });
  emit('give-started');
}
function give(item: InventoryItemDto) {
  if (item.quantity <= 1) { startGiving(item, 1); return; }
  givingItem.value = item;
  giveQty.value = item.quantity;
  giveDialogOpen.value = true;
}
function confirmGive() {
  const item = givingItem.value;
  if (!item) return;
  giveDialogOpen.value = false;
  startGiving(item, giveQty.value);
}

// ── View content (image, description) ──────────────────────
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
/* Uses the sheet's theme variables (--sh-*, SheetBody). */
.iv { display: flex; flex-direction: column; gap: 8px; }
.iv-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.iv-count {
  font-size: 0.75rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--sh-ink-muted);
}
.iv-add { color: var(--sh-accent) !important; }

.iv-list { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 4px; }
.iv-row {
  position: relative;
  display: grid;
  grid-template-columns: 36px minmax(0, 1fr) auto;
  align-items: center;
  column-gap: 10px;
  padding: 6px 8px;
  border: 1px solid var(--sh-line);
  border-radius: 6px;
  background: var(--sh-surface);
}
.iv-row:hover, .iv-row:focus-within { border-color: color-mix(in srgb, var(--sh-accent) 35%, transparent); }
.iv-thumb {
  width: 36px;
  height: 36px;
  border-radius: 4px;
  overflow: hidden;
  display: grid;
  place-items: center;
  background: var(--sh-surface-raised);
  color: var(--sh-ink-faint);
}
.iv-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
.iv-name {
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--sh-ink);
  font: inherit;
  font-size: 0.875rem;
  text-align: left;
}
.iv-name-text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.iv-name--toggle { cursor: pointer; }
.iv-name--toggle:hover .iv-name-text { color: var(--sh-accent); }
.iv-name--toggle:focus-visible { outline: 2px solid var(--sh-accent); outline-offset: 2px; border-radius: 2px; }
.iv-chevron { flex-shrink: 0; color: var(--sh-ink-faint); transition: transform 0.15s; }
.iv-row--open .iv-chevron { transform: rotate(180deg); }

.iv-qty { display: flex; align-items: center; gap: 2px; }
.iv-qty-n {
  min-width: 28px;
  padding: 1px 6px;
  border-radius: 999px;
  background: var(--sh-surface-raised);
  font-size: 0.75rem;
  text-align: center;
  color: var(--sh-ink);
}
.iv-step, .iv-act {
  width: 26px;
  height: 26px;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--sh-ink-muted);
  cursor: pointer;
}
.iv-step:hover:not(:disabled), .iv-act:hover { color: var(--sh-accent); background: rgba(255, 255, 255, 0.05); }
.iv-step:disabled { opacity: 0.35; cursor: default; }
.iv-step:focus-visible, .iv-act:focus-visible { outline: 2px solid var(--sh-accent); outline-offset: -2px; }
.iv-act--danger:hover { color: #F87171; }

/* Actions over the end of the row, shown on hover / focus */
.iv-actions {
  position: absolute;
  right: 92px;
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  gap: 2px;
  padding: 2px;
  border-radius: 6px;
  background: var(--sh-surface-raised);
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.12s;
}
.iv-row:hover .iv-actions, .iv-row:focus-within .iv-actions { opacity: 1; pointer-events: auto; }
.iv-actions:empty { display: none; }
.iv-row--open .iv-actions { top: 21px; }
@media (hover: none) {
  .iv-actions { position: static; transform: none; opacity: 1; pointer-events: auto; grid-column: 2 / 4; justify-self: end; background: transparent; }
}

.iv-desc {
  grid-column: 2 / 4;
  margin: 6px 0 2px;
  white-space: pre-line;
  font-size: 0.8125rem;
  line-height: 1.55;
  color: var(--sh-ink-muted);
}

.iv-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 32px 0;
  color: var(--sh-ink-faint);
}
.iv-empty p { margin: 0; font-size: 0.8125rem; }
</style>
