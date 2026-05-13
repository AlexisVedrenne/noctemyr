<template>
  <q-dialog
    :ref="(el: unknown) => { if (props.modelValue === undefined) (dialogRef as unknown as { value: unknown }).value = el }"
    :model-value="props.modelValue"
    @update:model-value="emit('update:modelValue', $event)"
    @hide="onDialogHide"
    :position="position === 'left' ? 'left' : 'standard'"
    :seamless="position === 'left'"
    :transition-show="position === 'left' ? 'slide-right' : undefined"
    :transition-hide="position === 'left' ? 'slide-left' : undefined"
  >
    <q-card :class="position === 'left' ? 'sheet-panel' : 'sheet-card'">

      <!-- ═══ MODE LEFT : header compact ═══ -->
      <template v-if="position === 'left'">
        <q-card-section class="panel-header q-pa-sm">
          <div class="row items-center no-wrap q-gutter-xs">
            <q-avatar size="36px" :color="avatarColor(character.name)">
              <img v-if="portraitUrl" :src="portraitUrl" />
              <span v-else class="avatar-letter-sm">{{ character.name.charAt(0).toUpperCase() }}</span>
            </q-avatar>
            <div class="col min-width-0">
              <div class="text-caption text-cream text-weight-bold ellipsis">{{ character.name }}</div>
              <div v-if="maxHp > 0" class="row items-center q-gutter-xs">
                <div class="hp-bar-track col">
                  <div class="hp-bar-fill" :style="hpBarStyle" />
                </div>
                <span class="text-caption text-muted hp-label">{{ currentHp }}/{{ maxHp }}</span>
              </div>
            </div>
            <q-btn flat round dense size="xs" icon="close" color="grey-6"
              @click="emit('update:modelValue', false)" />
          </div>
        </q-card-section>

        <div v-if="isMyTurn" class="turn-banner">
          <q-icon name="mdi-crown" size="14px" />
          <span>C'est votre tour !</span>
        </div>

        <template v-if="inCombat">
          <div v-if="target" class="target-strip">
            <q-icon name="mdi-target" color="negative" size="14px" />
            <span class="col ellipsis text-caption text-cream">{{ target.name }}</span>
            <span v-if="target.defense !== undefined" class="target-def">Déf. {{ target.defense }}</span>
            <q-btn flat round dense size="xs" icon="close" color="grey-7"
              @click="combatStore.setTarget(null)" />
          </div>
          <div v-else class="target-empty">
            <q-icon name="mdi-target-variant" color="grey-8" size="13px" />
            <span class="text-caption text-muted">Aucune cible sélectionnée</span>
          </div>
        </template>
      </template>

      <!-- ═══ MODE STANDARD : header complet ═══ -->
      <template v-else>
        <q-card-section class="header-section row items-center q-pb-sm">
          <q-avatar size="72px" class="q-mr-md char-avatar">
            <q-img v-if="portraitUrl" :src="portraitUrl" fit="cover" />
            <q-icon v-else name="person" size="36px" color="grey-6" />
          </q-avatar>
          <div class="column justify-center">
            <div class="text-h6 text-weight-bold text-accent">{{ character.name }}</div>
            <div class="text-caption text-grey-4">{{ character.type?.name }}</div>
            <div v-if="character.owner" class="text-caption text-grey-6 row items-center no-wrap">
              <q-icon name="person_outline" size="12px" class="q-mr-xs" />
              {{ character.owner.pseudo || character.owner.firstName || 'Joueur' }}
            </div>
          </div>
          <q-space />
          <q-btn flat round icon="close" @click="onDialogCancel" />
        </q-card-section>
      </template>

      <!-- Tabs -->
      <q-tabs
        v-model="tab"
        dense
        align="left"
        active-color="accent"
        indicator-color="accent"
        class="q-px-md"
      >
        <q-tab v-if="gameSystemKey" no-caps name="sheet" icon="casino" label="Fiche" />
        <q-tab no-caps name="inventory" icon="mdi-bag-personal" label="Inventaire" />
      </q-tabs>
      <q-separator />

      <q-scroll-area :class="position === 'left' ? 'panel-scroll' : 'dialog-scroll'">
        <q-tab-panels v-model="tab" animated>
          <!-- SHEET TAB -->
          <q-tab-panel v-if="gameSystemKey" name="sheet" class="q-pa-sm">
            <SimpleJdrCharacterSheet
              v-if="gameSystemKey === 'simple-jdr'"
              :character-id="character.id"
              :in-combat="inCombat"
              :target="target ?? null"
              :sheet-data="localSheetData"
              :can-edit="canEdit"
              :campaign-id="campaignId ?? (character as CharacterDto).campaign?.id ?? null"
              :author-id="character.id"
              @updated="localSheetData = $event"
            />
          </q-tab-panel>

          <!-- INVENTORY TAB -->
          <q-tab-panel name="inventory" class="q-pa-sm">
            <div class="row justify-between items-center q-mb-sm q-px-xs">
              <div class="text-subtitle2">
                {{ items.length }} objet{{ items.length !== 1 ? 's' : '' }}
              </div>
              <q-btn
                v-if="canEdit"
                flat round dense
                icon="add"
                color="accent"
                @click="openAddDialog"
              />
            </div>

            <q-list separator>
              <q-item v-for="item in items" :key="item.id" dense>
                <q-item-section>
                  <q-item-label class="row items-center q-gutter-xs">
                    <span>{{ item.name }}</span>
                    <q-btn
                      v-if="item.description || item.imageMediaFileId"
                      flat round dense size="xs"
                      icon="visibility"
                      color="grey-5"
                      @click="openItemViewer(item)"
                    >
                      <q-tooltip>Voir le contenu</q-tooltip>
                    </q-btn>
                  </q-item-label>
                </q-item-section>

                <q-item-section side style="min-width: 80px">
                  <div v-if="canEdit" class="row items-center q-gutter-xs">
                    <q-btn flat round dense size="xs" icon="remove" @click="changeQty(item, -1)" :disable="item.quantity <= 1" />
                    <span class="text-caption text-weight-medium">{{ item.quantity }}</span>
                    <q-btn flat round dense size="xs" icon="add" @click="changeQty(item, +1)" />
                  </div>
                  <span v-else class="text-caption">x{{ item.quantity }}</span>
                </q-item-section>

                <q-item-section v-if="canEdit" side>
                  <div class="row items-center">
                    <q-btn
                      v-if="campaignCharacters.length > 1"
                      flat round dense size="xs"
                      icon="mdi-account-arrow-right"
                      color="grey-5"
                      @click="openGiveDialog(item)"
                    >
                      <q-tooltip>Donner à un autre personnage</q-tooltip>
                    </q-btn>
                    <q-btn
                      flat round dense size="xs"
                      icon="delete"
                      class="delete-btn"
                      @click="confirmDeleteItem(item)"
                    >
                      <q-tooltip>Supprimer</q-tooltip>
                    </q-btn>
                  </div>
                </q-item-section>
              </q-item>

              <q-item v-if="items.length === 0">
                <q-item-section class="text-center q-py-lg">
                  <q-icon name="mdi-bag-personal-outline" size="40px" color="grey-8" class="q-mb-sm self-center" />
                  <div class="text-grey-6 text-caption">Inventaire vide</div>
                </q-item-section>
              </q-item>
            </q-list>
          </q-tab-panel>
        </q-tab-panels>
      </q-scroll-area>
    </q-card>

    <!-- Add/Edit item dialog -->
    <q-dialog v-model="addDialogOpen">
      <q-card style="min-width: 300px">
        <q-card-section>
          <div class="text-subtitle1">{{ editingItem ? 'Modifier' : 'Ajouter' }} un objet</div>
        </q-card-section>
        <q-card-section class="column q-gutter-sm">
          <q-input v-model="form.name" label="Nom *" outlined dense color="accent" />
          <q-input v-model="form.description" label="Description" outlined dense color="accent" autogrow type="textarea" />
          <q-input v-model.number="form.quantity" label="Quantité" outlined dense color="accent" type="number" min="1" />
        </q-card-section>
        <q-card-actions align="right">
          <q-btn flat no-caps label="Annuler" @click="addDialogOpen = false" />
          <q-btn flat no-caps color="accent" :label="editingItem ? 'Modifier' : 'Ajouter'" @click="submitItem" />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <!-- Give item dialog -->
    <q-dialog v-model="giveDialogOpen">
      <q-card style="min-width: 300px">
        <q-card-section>
          <div class="text-subtitle1">Donner « {{ givingItem?.name }} »</div>
        </q-card-section>
        <q-card-section>
          <q-select
            v-model="giveTarget"
            :options="giveTargetOptions"
            label="Personnage cible"
            outlined dense color="accent"
            option-label="name"
            option-value="id"
            emit-value map-options
          />
        </q-card-section>
        <q-card-actions align="right">
          <q-btn flat no-caps label="Annuler" @click="giveDialogOpen = false" />
          <q-btn flat no-caps color="accent" label="Donner" :disable="!giveTarget" @click="submitGive" />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <MapPinViewer v-model="itemViewerOpen" :pin="syntheticPin" />
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue';
import { useDialogPluginComponent, useQuasar } from 'quasar';
import type { CharacterDto } from 'src/interfaces/api/world/characterDto';
import type { CharacterLightDto } from 'src/interfaces/api/map/tokenDto';
import type { InventoryItemDto } from 'src/interfaces/api/inventory/inventoryItemDto';
import type { MapPinDto, MapPinType } from 'src/interfaces/api/map/mapPinDto';
import type { CombatTarget } from 'src/game-systems/combatTypes';
import { InventoryStore } from 'src/stores/inventory';
import { CombatStore } from 'src/stores/combat';
import { api } from 'src/boot/axios';
import { parseSheet } from 'src/game-systems/simple-jdr/types';
import MapPinViewer from './MapPinViewer.vue';
import SimpleJdrCharacterSheet from 'src/game-systems/simple-jdr/SimpleJdrCharacterSheet.vue';

const props = defineProps<{
  character: CharacterDto | CharacterLightDto;
  isMJ: boolean;
  currentUserId: string | null;
  campaignCharacters: CharacterDto[];
  gameSystemKey?: string | null;
  campaignId?: string | null;
  // v-model / side-panel support
  modelValue?: boolean;
  position?: 'standard' | 'left';
  inCombat?: boolean;
  isMyTurn?: boolean;
  target?: CombatTarget | null;
}>();

const emit = defineEmits([...useDialogPluginComponent.emits, 'update:modelValue']);
const { dialogRef, onDialogHide, onDialogCancel } = useDialogPluginComponent();
const $q = useQuasar();

const inventoryStore = InventoryStore();
const combatStore = CombatStore();

const tab = ref(props.gameSystemKey ? 'sheet' : 'inventory');
const localSheetData = ref<string | null | undefined>(props.character.sheetData);

watch(() => props.character.sheetData, (val) => {
  localSheetData.value = val;
});

const portraitUrl = computed(() => {
  const id = props.character.mediaFileId;
  if (!id) return null;
  return `${api.defaults.baseURL}/media/file/${id}?thumbnail=true`;
});

const canEdit = computed(
  () => props.isMJ || props.character.owner?.id === props.currentUserId,
);

const items = computed<InventoryItemDto[]>(
  () => inventoryStore.items[props.character.id] ?? [],
);

onMounted(() => {
  void inventoryStore.fetchInventory(props.character.id);
});

// ── Left-mode: HP bar ──────────────────────────────────────────────
const AVATAR_COLORS = [
  '#b3261e', '#e55b13', '#d18a47', '#c9a227', '#7da63f',
  '#2d7a6e', '#4a6b9a', '#7b4fa6', '#9a3d6e',
];
function avatarColor(name: string): string {
  return AVATAR_COLORS[name.charCodeAt(0) % AVATAR_COLORS.length] ?? '#e55b13';
}

const parsedSheet = computed(() => {
  if (props.position !== 'left' || props.gameSystemKey !== 'simple-jdr') return null;
  return parseSheet(localSheetData.value);
});
const currentHp = computed(() => parsedSheet.value?.pvCurrent ?? 0);
const maxHp = computed(() => parsedSheet.value?.pvMax ?? 0);
const hpBarStyle = computed(() => {
  const pct = maxHp.value > 0 ? Math.max(0, Math.min(1, currentHp.value / maxHp.value)) : 0;
  const r = Math.round(179 - pct * (179 - 125));
  const g = Math.round(38 + pct * (166 - 38));
  const b = Math.round(30 + pct * (63 - 30));
  return { width: `${Math.round(pct * 100)}%`, background: `rgb(${r}, ${g}, ${b})` };
});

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
  if (editingItem.value) {
    await inventoryStore.updateItem(props.character.id, editingItem.value.id, {
      name: form.value.name,
      ...(form.value.description ? { description: form.value.description } : {}),
      quantity: form.value.quantity,
    });
  } else {
    await inventoryStore.addItem(props.character.id, {
      name: form.value.name,
      ...(form.value.description ? { description: form.value.description } : {}),
      quantity: form.value.quantity,
    });
  }
  addDialogOpen.value = false;
}

async function changeQty(item: InventoryItemDto, delta: number) {
  const newQty = item.quantity + delta;
  if (newQty < 1) return;
  await inventoryStore.updateItem(props.character.id, item.id, {
    name: item.name,
    ...(item.description ? { description: item.description } : {}),
    quantity: newQty,
  });
}

function confirmDeleteItem(item: InventoryItemDto) {
  $q.dialog({
    title: 'Supprimer',
    message: `Supprimer « ${item.name} » ?`,
    cancel: { flat: true, label: 'Annuler' },
    ok: { flat: true, color: 'negative', label: 'Supprimer' },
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

const syntheticPin = computed<MapPinDto | null>(() => {
  const item = viewingItem.value;
  if (!item) return null;
  const type = (item.sourcePinType as MapPinType | undefined) ?? (item.imageMediaFileId ? 'Image' : 'Text');
  return {
    id: item.sourcePinId ?? '',
    mapStageId: '',
    posX: 0, posY: 0,
    type,
    title: item.name,
    ...(item.description ? { content: item.description } : {}),
    ...(item.imageMediaFileId ? { mediaFileId: item.imageMediaFileId } : {}),
    isVisibleToPlayers: true,
    isClickable: false,
    isPickupable: false,
    isPickedUp: false,
    triggerOnApproach: false,
    triggerRadius: 0,
    createdAt: item.createdAt,
    updatedAt: item.createdAt,
  };
});

const giveDialogOpen = ref(false);
const givingItem = ref<InventoryItemDto | null>(null);
const giveTarget = ref<string | null>(null);

const giveTargetOptions = computed(() =>
  props.campaignCharacters.filter((c) => c.id !== props.character.id),
);

function openGiveDialog(item: InventoryItemDto) {
  givingItem.value = item;
  giveTarget.value = null;
  giveDialogOpen.value = true;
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
/* ── Mode standard ── */
.sheet-card {
  width: 500px;
  max-width: 95vw;
  background: #1e1e2e;
  color: #e0e0e0;
}

.header-section {
  background: linear-gradient(135deg, rgba(139, 92, 246, 0.08) 0%, transparent 60%);
  border-bottom: 1px solid rgba(139, 92, 246, 0.12);
}

.char-avatar {
  flex-shrink: 0;
  border: 2px solid rgba(139, 92, 246, 0.5);
  box-shadow: 0 0 16px rgba(139, 92, 246, 0.3);
  border-radius: 50% !important;
  overflow: hidden;
}

.dialog-scroll {
  min-height: 360px;
  max-height: 65vh;
}

/* ── Mode left (panneau combat) ── */
.sheet-panel {
  width: 300px;
  max-width: 95vw;
  height: calc(100vh - 60px);
  display: flex;
  flex-direction: column;
  background: rgba(13, 9, 6, 0.97);
  border: 1px solid rgba(229, 91, 19, 0.2);
  border-radius: 0 8px 8px 0;
  overflow: hidden;
}

.panel-header {
  background: rgba(229, 91, 19, 0.08);
  border-bottom: 1px solid rgba(229, 91, 19, 0.15);
  flex-shrink: 0;
}

.panel-scroll {
  flex: 1;
  min-height: 0;
}

.turn-banner {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  background: rgba(201, 162, 39, 0.15);
  border-bottom: 1px solid rgba(201, 162, 39, 0.35);
  color: #f0c040;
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
  border-bottom: 1px solid rgba(239, 68, 68, 0.2);
  flex-shrink: 0;
}

.target-empty {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.04);
  flex-shrink: 0;
}

.target-def {
  font-size: 0.65rem;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 8px;
  background: rgba(239, 68, 68, 0.15);
  border: 1px solid rgba(239, 68, 68, 0.3);
  color: #fca5a5;
  white-space: nowrap;
  flex-shrink: 0;
}

.hp-bar-track {
  height: 4px;
  background: rgba(255, 255, 255, 0.08);
  border-radius: 2px;
  overflow: hidden;
}

.hp-bar-fill {
  height: 100%;
  border-radius: 2px;
  transition: width 300ms ease;
}

.hp-label {
  font-size: 0.6rem;
  white-space: nowrap;
}

/* ── Commun ── */
.text-cream { color: #f0e4d2; }
.text-muted { color: #9a8878; }
.ellipsis { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.min-width-0 { min-width: 0; }
.avatar-letter-sm { font-size: 0.9rem; font-weight: 700; color: #f0e4d2; }

.delete-btn {
  color: rgba(255, 255, 255, 0.2) !important;
  transition: color 0.15s;
}
.delete-btn:hover {
  color: #f44336 !important;
}
</style>
