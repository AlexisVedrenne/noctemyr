<template>
  <!-- ═══ MODE PAGE (mobile inline, pas de q-dialog) ═══ -->
  <div v-if="props.page" style="height:100%;display:flex;flex-direction:column;">
    <div class="sheet-page">
      <div class="panel-header">
        <div class="row items-center no-wrap" style="gap: 8px">
          <q-avatar size="36px" :style="{ background: avatarColor(character.name) }">
            <img v-if="portraitUrl" :src="portraitUrl" />
            <span v-else class="avatar-letter-sm">{{ character.name.charAt(0).toUpperCase() }}</span>
          </q-avatar>
          <div class="col min-width-0">
            <div class="panel-char-name ellipsis">{{ character.name }}</div>
          </div>
        </div>
      </div>

      <div v-if="isMyTurn" class="turn-banner">
        <q-icon name="mdi-crown" size="14px" />
        <span>C'est votre tour !</span>
      </div>

      <template v-if="inCombat">
        <div v-if="target" class="target-strip">
          <q-icon name="mdi-target" color="negative" size="14px" />
          <span class="col ellipsis text-caption" style="color: #EEF2FF">{{ target.name }}</span>
          <span v-if="target.defense !== undefined" class="target-def">{{ t('game.characterSheet.defLabel') }} {{ target.defense }}</span>
          <q-btn flat round dense size="xs" icon="close" color="grey-7"
            @click="combatStore.setTarget(null)" />
        </div>
        <div v-else class="target-empty">
          <q-icon name="mdi-target-variant" color="grey-8" size="13px" />
          <span class="text-caption" style="color: rgba(165, 180, 252, 0.45)">{{ t('game.characterSheet.noTarget') }}</span>
        </div>
      </template>

      <div v-if="gameSystemKey" class="tab-bar">
        <div class="tab-item" :class="{ 'tab-active': tab === 'sheet' }" @click="tab = 'sheet'">
          <q-icon name="mdi-dice-d20" size="13px" /><span>{{ t('game.characterSheet.tabSheet') }}</span>
        </div>
        <div class="tab-item" :class="{ 'tab-active': tab === 'inventory' }" @click="tab = 'inventory'">
          <q-icon name="mdi-bag-personal" size="13px" /><span>{{ t('game.characterSheet.tabInventory') }}</span>
        </div>
      </div>

      <q-scroll-area class="panel-scroll">
        <q-tab-panels v-model="tab" animated>
          <q-tab-panel v-if="gameSystemKey" name="sheet" class="q-pa-sm">
            <component :is="sheetComponent" v-if="sheetComponent"
              :character-id="character.id" :token-id="token?.id ?? null" :in-combat="inCombat" :target="target ?? null"
              :sheet-data="localSheetData" :can-edit="canEdit"
              :campaign-id="campaignId ?? (character as CharacterDto).campaign?.id ?? null"
              :author-id="character.id" :compact="false"
              @updated="localSheetData = $event" @summary="summary = $event" />
          </q-tab-panel>
          <q-tab-panel name="inventory" class="q-pa-sm">
            <div class="row justify-between items-center q-mb-sm q-px-xs">
              <div class="inv-count">{{ items.length }} {{ t('game.characterSheet.invItem', items.length) }}</div>
              <q-btn v-if="canEdit" flat round dense icon="add" color="primary" @click="openAddDialog" />
            </div>
            <q-list separator>
              <q-item v-for="item in items" :key="item.id" dense>
                <q-item-section>
                  <q-item-label class="row items-center q-gutter-xs">
                    <span class="item-name">{{ item.name }}</span>
                    <q-btn v-if="item.description || item.imageMediaFileId"
                      flat round dense size="xs" icon="visibility" color="grey-5"
                      @click="openItemViewer(item)"><q-tooltip>{{ t('game.characterSheet.tooltipViewContent') }}</q-tooltip></q-btn>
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
                    <q-btn v-if="campaignCharacters.length > 1"
                      flat round dense size="xs" icon="mdi-account-arrow-right" color="grey-5"
                      @click="openGiveDialog(item)"><q-tooltip>{{ t('game.characterSheet.tooltipGive') }}</q-tooltip></q-btn>
                    <q-btn flat round dense size="xs" icon="delete" class="delete-btn" @click="confirmDeleteItem(item)">
                      <q-tooltip>{{ t('character.item.delete') }}</q-tooltip></q-btn>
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
          </q-tab-panel>
        </q-tab-panels>
      </q-scroll-area>
    </div>
  </div>

  <!-- ═══ MODE DIALOG / PANEL (desktop — q-dialog original) ═══ -->
  <q-dialog
    v-else
    :model-value="props.modelValue"
    @update:model-value="emit('update:modelValue', $event)"
    @hide="emit('update:modelValue', false)"
    :position="isPanel ? 'left' : 'standard'"
    seamless
    :transition-show="isPanel ? 'slide-right' : undefined"
    :transition-hide="isPanel ? 'slide-left' : undefined"
  >
    <div :class="isPanel ? 'sheet-panel' : 'sheet-card'" :style="cardStyle">

      <!-- ═══ MODE LEFT : header compact ═══ -->
      <template v-if="isPanel">
        <div class="panel-header">
          <div class="row items-center no-wrap" style="gap: 8px">
            <q-avatar size="36px" :style="{ background: avatarColor(character.name) }">
              <img v-if="portraitUrl" :src="portraitUrl" />
              <span v-else class="avatar-letter-sm">{{ character.name.charAt(0).toUpperCase() }}</span>
            </q-avatar>
            <div class="col min-width-0">
              <div class="panel-char-name ellipsis">{{ character.name }}</div>
            </div>
            <q-btn flat round dense size="xs" icon="close" color="grey-6"
              @click="emit('update:modelValue', false)" />
          </div>
        </div>

        <div v-if="isMyTurn" class="turn-banner">
          <q-icon name="mdi-crown" size="14px" />
          <span>{{ t('game.characterSheet.turnBanner') }}</span>
        </div>

        <template v-if="inCombat">
          <div v-if="target" class="target-strip">
            <q-icon name="mdi-target" color="negative" size="14px" />
            <span class="col ellipsis text-caption" style="color: #EEF2FF">{{ target.name }}</span>
            <span v-if="target.defense !== undefined" class="target-def">{{ t('game.characterSheet.defLabel') }} {{ target.defense }}</span>
            <q-btn flat round dense size="xs" icon="close" color="grey-7"
              @click="combatStore.setTarget(null)" />
          </div>
          <div v-else class="target-empty">
            <q-icon name="mdi-target-variant" color="grey-8" size="13px" />
            <span class="text-caption" style="color: rgba(165, 180, 252, 0.45)">{{ t('game.characterSheet.noTarget') }}</span>
          </div>
        </template>
      </template>

      <!-- ═══ MODE STANDARD : header DA ═══ -->
      <template v-else>
        <div class="header-bar" />
        <div class="dialog-header" @mousedown="startDrag">
          <div class="header-icon">
            <q-img v-if="portraitUrl" :src="portraitUrl" fit="cover" style="width: 32px; height: 32px; border-radius: 8px;" />
            <q-icon v-else name="mdi-account" size="16px" color="primary" />
          </div>
          <div class="header-info">
            <div class="header-title">{{ character.name }}</div>
            <div v-if="character.type?.name" class="header-subtitle">{{ character.type.name }}</div>
          </div>
          <div v-if="character.owner" class="owner-badge">
            <q-icon name="mdi-account-outline" size="11px" />
            {{ character.owner.pseudo || character.owner.firstName || t('game.characterSheet.ownerFallback') }}
          </div>
          <q-btn flat round dense icon="close" color="grey-5" size="sm"
            @click="emit('update:modelValue', false)" />
        </div>
      </template>

      <!-- ── Tab bar ── -->
      <div v-if="gameSystemKey" class="tab-bar">
        <div class="tab-item" :class="{ 'tab-active': tab === 'sheet' }" @click="tab = 'sheet'">
          <q-icon name="mdi-dice-d20" size="13px" />
          <span>{{ t('game.characterSheet.tabSheet') }}</span>
        </div>
        <div class="tab-item" :class="{ 'tab-active': tab === 'inventory' }" @click="tab = 'inventory'">
          <q-icon name="mdi-bag-personal" size="13px" />
          <span>{{ t('game.characterSheet.tabInventory') }}</span>
        </div>
      </div>

      <!-- ── Content ── -->
      <q-scroll-area :class="isPanel ? 'panel-scroll' : 'dialog-scroll'">
        <q-tab-panels v-model="tab" animated>
          <!-- SHEET TAB -->
          <q-tab-panel v-if="gameSystemKey" name="sheet" class="q-pa-sm">
            <component
              :is="sheetComponent"
              v-if="sheetComponent"
              :character-id="character.id"
              :token-id="token?.id ?? null"
              :in-combat="inCombat"
              :target="target ?? null"
              :sheet-data="localSheetData"
              :can-edit="canEdit"
              :campaign-id="campaignId ?? (character as CharacterDto).campaign?.id ?? null"
              :author-id="character.id"
              :compact="false"
              @updated="localSheetData = $event"
              @summary="summary = $event"
            />
          </q-tab-panel>

          <!-- INVENTORY TAB -->
          <q-tab-panel name="inventory" class="q-pa-sm">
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
                      v-if="campaignCharacters.length > 1"
                      flat round dense size="xs" icon="mdi-account-arrow-right" color="grey-5"
                      @click="openGiveDialog(item)"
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
          </q-tab-panel>
        </q-tab-panels>
      </q-scroll-area>
    </div>

    <!-- Add/Edit item dialog -->
    <q-dialog v-model="addDialogOpen">
      <div class="sub-dialog">
        <div class="header-bar" />
        <div class="dialog-header">
          <div class="header-icon">
            <q-icon :name="editingItem ? 'mdi-pencil' : 'mdi-plus'" size="16px" color="primary" />
          </div>
          <div class="header-title">{{ editingItem ? t('game.characterSheet.itemDialog.titleEdit') : t('game.characterSheet.itemDialog.titleAdd') }}</div>
          <q-btn flat round dense icon="close" color="grey-5" size="sm" @click="addDialogOpen = false" />
        </div>
        <div class="dialog-body">
          <q-input v-model="form.name" :label="t('game.characterSheet.itemDialog.nameLabel')" outlined dense dark color="primary" class="dialog-input" />
          <q-input v-model="form.description" :label="t('game.characterSheet.itemDialog.descLabel')" outlined dark color="primary" autogrow type="textarea" class="dialog-input" />
          <q-input v-model.number="form.quantity" :label="t('game.characterSheet.itemDialog.qtyLabel')" outlined dense dark color="primary" type="number" min="1" class="dialog-input" />
        </div>
        <div class="dialog-footer">
          <button class="btn-cancel" @click="addDialogOpen = false">{{ t('common.cancel') }}</button>
          <q-btn class="btn-submit" no-caps :label="editingItem ? t('game.characterSheet.itemDialog.editBtn') : t('game.characterSheet.itemDialog.addBtn')" @click="submitItem" />
        </div>
      </div>
    </q-dialog>

    <!-- Give item dialog -->
    <q-dialog v-model="giveDialogOpen">
      <div class="sub-dialog">
        <div class="header-bar" />
        <div class="dialog-header">
          <div class="header-icon">
            <q-icon name="mdi-account-arrow-right" size="16px" color="primary" />
          </div>
          <div class="header-title">{{ t('game.characterSheet.giveDialog.title', { name: givingItem?.name }) }}</div>
          <q-btn flat round dense icon="close" color="grey-5" size="sm" @click="giveDialogOpen = false" />
        </div>
        <div class="dialog-body">
          <q-select
            v-model="giveTarget"
            :options="giveTargetOptions"
            :label="t('game.characterSheet.giveDialog.targetLabel')"
            outlined dense dark color="primary"
            option-label="name"
            option-value="id"
            emit-value map-options
            class="dialog-input"
          />
        </div>
        <div class="dialog-footer">
          <button class="btn-cancel" @click="giveDialogOpen = false">{{ t('common.cancel') }}</button>
          <q-btn class="btn-submit" no-caps :label="t('game.characterSheet.giveDialog.giveBtn')" :disable="!giveTarget" @click="submitGive" />
        </div>
      </div>
    </q-dialog>

    <MapPinViewer v-model="itemViewerOpen" :pin="syntheticPin" />
  </q-dialog>

  <!-- Sub-dialogs du mode page (téléportent vers body indépendamment) -->
  <template v-if="props.page">
    <q-dialog v-model="addDialogOpen">
      <div class="sub-dialog">
        <div class="header-bar" />
        <div class="dialog-header">
          <div class="header-icon">
            <q-icon :name="editingItem ? 'mdi-pencil' : 'mdi-plus'" size="16px" color="primary" />
          </div>
          <div class="header-title">{{ editingItem ? t('game.characterSheet.itemDialog.titleEdit') : t('game.characterSheet.itemDialog.titleAdd') }}</div>
          <q-btn flat round dense icon="close" color="grey-5" size="sm" @click="addDialogOpen = false" />
        </div>
        <div class="dialog-body">
          <q-input v-model="form.name" :label="t('game.characterSheet.itemDialog.nameLabel')" outlined dense dark color="primary" class="dialog-input" />
          <q-input v-model="form.description" :label="t('game.characterSheet.itemDialog.descLabel')" outlined dark color="primary" autogrow type="textarea" class="dialog-input" />
          <q-input v-model.number="form.quantity" :label="t('game.characterSheet.itemDialog.qtyLabel')" outlined dense dark color="primary" type="number" min="1" class="dialog-input" />
        </div>
        <div class="dialog-footer">
          <button class="btn-cancel" @click="addDialogOpen = false">{{ t('common.cancel') }}</button>
          <q-btn class="btn-submit" no-caps :label="editingItem ? t('game.characterSheet.itemDialog.editBtn') : t('game.characterSheet.itemDialog.addBtn')" @click="submitItem" />
        </div>
      </div>
    </q-dialog>
    <q-dialog v-model="giveDialogOpen">
      <div class="sub-dialog">
        <div class="header-bar" />
        <div class="dialog-header">
          <div class="header-icon">
            <q-icon name="mdi-account-arrow-right" size="16px" color="primary" />
          </div>
          <div class="header-title">{{ t('game.characterSheet.giveDialog.title', { name: givingItem?.name }) }}</div>
          <q-btn flat round dense icon="close" color="grey-5" size="sm" @click="giveDialogOpen = false" />
        </div>
        <div class="dialog-body">
          <q-select v-model="giveTarget" :options="giveTargetOptions" label="Personnage cible"
            outlined dense dark color="primary" option-label="name" option-value="id"
            emit-value map-options class="dialog-input" />
        </div>
        <div class="dialog-footer">
          <button class="btn-cancel" @click="giveDialogOpen = false">{{ t('common.cancel') }}</button>
          <q-btn class="btn-submit" no-caps :label="t('game.characterSheet.giveDialog.giveBtn')" :disable="!giveTarget" @click="submitGive" />
        </div>
      </div>
    </q-dialog>
    <MapPinViewer v-model="itemViewerOpen" :pin="syntheticPin" />
  </template>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQuasar } from 'quasar';
import type { CharacterDto } from 'src/interfaces/api/world/characterDto';
import type { CharacterLightDto, TokenDto } from 'src/interfaces/api/map/tokenDto';
import { tokenSheet } from 'src/game-systems/core/sheetAccess';
import type { InventoryItemDto } from 'src/interfaces/api/inventory/inventoryItemDto';
import type { MapPinDto } from 'src/interfaces/api/map/mapPinDto';
import type { CombatTarget } from 'src/game-systems/combatTypes';
import { InventoryStore } from 'src/stores/inventory';
import { CombatStore } from 'src/stores/combat';
import { useCampaignPermissions } from 'src/composables/useCampaignPermissions';
import { mediaUrl } from 'src/utils/mediaUrl';
import { useGiveMode } from 'src/composables/useGiveMode';
import type { SheetSummary } from 'src/game-systems/sheetSummary';
import { itemToMapPin } from 'src/game-systems/inventoryUtils';
import MapPinViewer from './MapPinViewer.vue';
import { gameSystemRegistry } from 'src/game-systems/core/GameSystemRegistry';

const props = defineProps<{
  character: CharacterDto | CharacterLightDto;
  // Token dont on montre la fiche : sa copie propre si le perso n'est pas lié.
  token?: TokenDto | null;
  isMJ: boolean;
  currentUserId: string | null;
  campaignCharacters: CharacterDto[];
  gameSystemKey?: string | null;
  campaignId?: string | null;
  // v-model / side-panel support
  modelValue?: boolean;
  position?: 'standard' | 'left';
  page?: boolean;
  inCombat?: boolean;
  isMyTurn?: boolean;
  target?: CombatTarget | null;
}>();

const { t } = useI18n();

const emit = defineEmits<{ 'update:modelValue': [v: boolean] }>();
const $q = useQuasar();
const inventoryStore = InventoryStore();
const { startGive } = useGiveMode();
const combatStore = CombatStore();

const { canEditCharacters } = useCampaignPermissions();
const isPanel = computed(() => props.position === 'left');
const tab = ref(props.gameSystemKey ? 'sheet' : 'inventory');

// ── Drag (standard mode only) ──────────────────────────────────────
const DRAG_POS_KEY = 'noctaris:sheet-dialog-pos';

function loadDragPos(): { x: number; y: number } {
  try {
    const raw = localStorage.getItem(DRAG_POS_KEY);
    if (raw) return JSON.parse(raw) as { x: number; y: number };
  } catch { /* ignore */ }
  return { x: 0, y: 0 };
}

const dragPos = ref(loadDragPos());
const isDragging = ref(false);
let _startX = 0, _startY = 0, _startPx = 0, _startPy = 0;

const cardStyle = computed(() => {
  if (isPanel.value) return {};
  return { transform: `translate(${dragPos.value.x}px, ${dragPos.value.y}px)` };
});

function startDrag(e: MouseEvent) {
  if ((e.target as Element).closest('button, [role="button"], a')) return;
  isDragging.value = true;
  _startX = e.clientX; _startY = e.clientY;
  _startPx = dragPos.value.x; _startPy = dragPos.value.y;
  document.addEventListener('mousemove', onDragMove);
  document.addEventListener('mouseup', stopDrag);
}

function onDragMove(e: MouseEvent) {
  dragPos.value = { x: _startPx + e.clientX - _startX, y: _startPy + e.clientY - _startY };
}

function stopDrag() {
  isDragging.value = false;
  localStorage.setItem(DRAG_POS_KEY, JSON.stringify(dragPos.value));
  document.removeEventListener('mousemove', onDragMove);
  document.removeEventListener('mouseup', stopDrag);
}

onUnmounted(() => {
  document.removeEventListener('mousemove', onDragMove);
  document.removeEventListener('mouseup', stopDrag);
});
const shownSheet = () => (props.token ? tokenSheet(props.token) : props.character.sheetData);
const localSheetData = ref<string | null | undefined>(shownSheet());

watch(shownSheet, (val) => {
  localSheetData.value = val;
});

const portraitUrl = computed(() => {
  const id = props.character.mediaFileId;
  if (!id) return null;
  return mediaUrl(id, true);
});

const canEdit = computed(() => {
  if (props.isMJ) return true;
  if (props.character.owner?.id !== props.currentUserId) return false;
  return canEditCharacters();
});

const items = computed<InventoryItemDto[]>(
  () => inventoryStore.items[props.character.id] ?? [],
);

onMounted(() => {
  void inventoryStore.fetchInventory(props.character.id);
});

// ── Left-mode: header summary ─────────────────────────────────────
const AVATAR_COLORS = [
  '#b3261e', '#e55b13', '#d18a47', '#c9a227', '#7da63f',
  '#2d7a6e', '#4a6b9a', '#7b4fa6', '#9a3d6e',
];
function avatarColor(name: string): string {
  return AVATAR_COLORS[name.charCodeAt(0) % AVATAR_COLORS.length] ?? '#e55b13';
}

const summary = ref<SheetSummary | null>(null);
const sheetComponent = computed(() =>
  props.gameSystemKey ? gameSystemRegistry.get(props.gameSystemKey)?.sheetComponent : undefined
);

// ── Inventory ──────────────────────────────────────────────────────
const addDialogOpen = ref(false);
const editingItem = ref<InventoryItemDto | null>(null);
const form = ref({ name: '', description: '', quantity: 1 });

function openAddDialog() {
  editingItem.value = null;
  form.value = { name: '', description: '', quantity: 1 };
  addDialogOpen.value = true;
}

async function submitItem() {
  if (!form.value.name.trim()) return;
  const payload = {
    name: form.value.name,
    quantity: form.value.quantity,
    ...(form.value.description ? { description: form.value.description } : {}),
  };
  if (editingItem.value) {
    await inventoryStore.updateItem(props.character.id, editingItem.value.id, payload);
  } else {
    await inventoryStore.addItem(props.character.id, payload);
  }
  addDialogOpen.value = false;
}

async function changeQty(item: InventoryItemDto, delta: number) {
  const newQty = item.quantity + delta;
  if (newQty < 1) return;
  await inventoryStore.updateItem(props.character.id, item.id, {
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
    void inventoryStore.deleteItem(props.character.id, item.id);
  });
}

const itemViewerOpen = ref(false);
const viewingItem = ref<InventoryItemDto | null>(null);

function openItemViewer(item: InventoryItemDto) {
  viewingItem.value = item;
  itemViewerOpen.value = true;
}

const syntheticPin = computed<MapPinDto | null>(() =>
  viewingItem.value ? itemToMapPin(viewingItem.value) : null,
);

const giveDialogOpen = ref(false);
const givingItem = ref<InventoryItemDto | null>(null);
const giveTarget = ref<string | null>(null);

const giveTargetOptions = computed(() =>
  props.campaignCharacters.filter((c) => c.id !== props.character.id),
);

function openGiveDialog(item: InventoryItemDto) {
  startGive({ itemId: item.id, itemName: item.name, sourceCharacterId: props.character.id  });
  emit('update:modelValue', false);
}

async function submitGive() {
  if (!givingItem.value || !giveTarget.value) return;
  await inventoryStore.giveItem(props.character.id, givingItem.value.id, {
    targetCharacterId: giveTarget.value,
  });
  giveDialogOpen.value = false;
}
</script>

<style scoped>
/* ═══ MODE STANDARD — DA dark glass ═══ */
.sheet-card {
  width: 520px;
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

/* ═══ MODE PAGE (mobile plein écran) ═══ */
.sheet-page {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: rgba(13, 9, 30, 0.97);
  overflow: hidden;
  color: #EEF2FF;
}

/* ═══ MODE LEFT (panneau combat) — dark indigo ═══ */
.sheet-panel {
  width: 360px;
  max-width: 95vw;
  height: calc(100vh - 60px);
  display: flex;
  flex-direction: column;
  background: rgba(13, 9, 30, 0.97);
  border: 1px solid rgba(99, 102, 241, 0.20);
  border-radius: 0 12px 12px 0;
  overflow: hidden;
  color: #EEF2FF;
}

.panel-header {
  background: rgba(99, 102, 241, 0.08);
  border-bottom: 1px solid rgba(99, 102, 241, 0.15);
  padding: 10px 12px;
  flex-shrink: 0;
}

.panel-char-name {
  font-family: 'Gloock', serif;
  font-size: 0.85rem;
  color: #EEF2FF;
  font-weight: 400;
}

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

.header-info {
  flex: 1;
  min-width: 0;
}

.header-title {
  font-family: 'Gloock', serif;
  font-size: 1rem;
  color: #EEF2FF;
  line-height: 1.2;
}

.header-subtitle {
  font-size: 11px;
  color: rgba(165, 180, 252, 0.55);
  margin-top: 2px;
}

.owner-badge {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: #FBBF24;
  background: rgba(251, 191, 36, 0.10);
  border: 1px solid rgba(251, 191, 36, 0.20);
  border-radius: 20px;
  padding: 2px 8px;
  flex-shrink: 0;
}

/* ═══ Tab bar ═══ */
.tab-bar {
  display: flex;
  flex-shrink: 0;
  border-bottom: 1px solid rgba(167, 139, 250, 0.10);
  background: rgba(0, 0, 0, 0.15);
}

.tab-item {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 9px 16px;
  font-size: 0.65rem;
  font-weight: 700;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  color: rgba(165, 180, 252, 0.35);
  cursor: pointer;
  border-bottom: 2px solid transparent;
  transition: color 150ms, border-color 150ms;
  user-select: none;
}

.tab-item:hover {
  color: rgba(165, 180, 252, 0.65);
}

.tab-active {
  color: #FBBF24 !important;
  border-bottom-color: #FBBF24;
}

/* ═══ Scroll areas ═══ */
.dialog-scroll {
  height: 60vh;
  max-height: 60vh;
}

.panel-scroll {
  flex: 1;
  min-height: 0;
}

/* ═══ Tab panels / list overrides ═══ */
:deep(.q-tab-panels) { background: transparent; }
:deep(.q-tab-panel) { background: transparent; }
:deep(.q-item) { color: #EEF2FF; }
:deep(.q-item__label) { color: #EEF2FF; }
:deep(.q-separator) { background: rgba(167, 139, 250, 0.10); }
:deep(.q-scrollarea__thumb) { background: rgba(99, 102, 241, 0.35); }

/* ═══ Combat banners ═══ */
.turn-banner {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  background: rgba(251, 191, 36, 0.12);
  border-bottom: 1px solid rgba(251, 191, 36, 0.30);
  color: #FBBF24;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  flex-shrink: 0;
}

.target-strip {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  background: rgba(239, 68, 68, 0.08);
  border-bottom: 1px solid rgba(239, 68, 68, 0.20);
  flex-shrink: 0;
}

.target-empty {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border-bottom: 1px solid rgba(167, 139, 250, 0.06);
  flex-shrink: 0;
}

.target-def {
  font-size: 0.65rem;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 8px;
  background: rgba(239, 68, 68, 0.15);
  border: 1px solid rgba(239, 68, 68, 0.30);
  color: #fca5a5;
  white-space: nowrap;
  flex-shrink: 0;
}

/* ═══ Resource bars ═══ */
.res-bar-track {
  height: 4px;
  background: rgba(165, 180, 252, 0.10);
  border-radius: 2px;
  overflow: hidden;
}

.res-bar-fill {
  height: 100%;
  border-radius: 2px;
  transition: width 300ms ease;
}

.hp-label {
  font-size: 0.6rem;
  color: rgba(165, 180, 252, 0.55);
  white-space: nowrap;
}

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

/* ═══ Misc ═══ */
.ellipsis { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.min-width-0 { min-width: 0; }
.avatar-letter-sm { font-size: 0.9rem; font-weight: 700; color: #EEF2FF; }
</style>
