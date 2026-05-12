<template>
  <q-dialog ref="dialogRef" @hide="onDialogHide">
    <q-card class="sheet-card">
      <!-- Header -->
      <q-card-section class="row items-center q-pb-none">
        <q-avatar v-if="portraitUrl" size="48px" class="q-mr-sm">
          <q-img :src="portraitUrl" fit="cover" />
        </q-avatar>
        <div>
          <div class="text-h6 text-accent">{{ character.name }}</div>
          <div class="text-caption text-grey-5">{{ character.type?.name }}</div>
        </div>
        <q-space />
        <q-btn flat round icon="close" @click="onDialogCancel" />
      </q-card-section>

      <!-- Tabs -->
      <q-tabs
        v-model="tab"
        dense
        align="left"
        active-color="accent"
        indicator-color="accent"
        class="q-px-md"
      >
        <q-tab no-caps name="infos" icon="person" label="Infos" />
        <q-tab v-if="gameSystemKey" no-caps name="sheet" icon="casino" label="Fiche" />
        <q-tab no-caps name="inventory" icon="mdi-bag-personal" label="Inventaire" />
      </q-tabs>
      <q-separator />

      <q-tab-panels v-model="tab" animated style="min-height: 300px">
        <!-- INFOS TAB -->
        <q-tab-panel name="infos" class="q-pa-md">
          <div class="column q-gutter-sm">
            <div v-if="portraitUrl" class="row justify-center q-mb-sm">
              <q-img :src="portraitUrl" fit="cover" style="width: 120px; height: 120px; border-radius: 12px;" />
            </div>
            <q-field label="Nom" stack-label borderless>
              <template #control>
                <div class="self-center">{{ character.name }}</div>
              </template>
            </q-field>
            <q-field label="Type" stack-label borderless>
              <template #control>
                <q-chip v-if="character.type" dense>
                  {{ character.type.name }}
                </q-chip>
              </template>
            </q-field>
            <q-field v-if="character.owner" label="Joueur" stack-label borderless>
              <template #control>
                <div class="self-center">
                  {{ character.owner.pseudo || character.owner.firstName || 'Joueur' }}
                </div>
              </template>
            </q-field>
          </div>
        </q-tab-panel>

        <!-- SHEET TAB -->
        <q-tab-panel v-if="gameSystemKey" name="sheet" class="q-pa-sm">
          <SimpleJdrCharacterSheet
            v-if="gameSystemKey === 'simple-jdr'"
            :inCombat="false"
            :character-id="character.id"
            :sheet-data="localSheetData"
            :can-edit="canEdit"
            :campaign-id="character.campaign?.id ?? null"
            :author-id="currentUserId"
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
              flat
              round
              dense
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

              <!-- Quantity -->
              <q-item-section side style="min-width: 80px">
                <div class="row items-center q-gutter-xs" v-if="canEdit">
                  <q-btn
                    flat
                    round
                    dense
                    size="xs"
                    icon="remove"
                    @click="changeQty(item, -1)"
                    :disable="item.quantity <= 1"
                  />
                  <span class="text-caption text-weight-medium">{{ item.quantity }}</span>
                  <q-btn
                    flat
                    round
                    dense
                    size="xs"
                    icon="add"
                    @click="changeQty(item, +1)"
                  />
                </div>
                <span v-else class="text-caption">x{{ item.quantity }}</span>
              </q-item-section>

              <!-- Actions -->
              <q-item-section v-if="canEdit" side>
                <div class="row">
                  <q-btn
                    v-if="campaignCharacters.length > 1"
                    flat
                    round
                    dense
                    size="xs"
                    icon="mdi-account-arrow-right"
                    color="primary"
                    @click="openGiveDialog(item)"
                  >
                    <q-tooltip>Donner</q-tooltip>
                  </q-btn>
                  <q-btn
                    flat
                    round
                    dense
                    size="xs"
                    icon="delete"
                    color="negative"
                    @click="deleteItem(item)"
                  />
                </div>
              </q-item-section>
            </q-item>

            <q-item v-if="items.length === 0">
              <q-item-section class="text-center text-grey-6 q-py-md">
                Inventaire vide
              </q-item-section>
            </q-item>
          </q-list>
        </q-tab-panel>
      </q-tab-panels>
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
            outlined
            dense
            color="accent"
            option-label="name"
            option-value="id"
            emit-value
            map-options
          />
        </q-card-section>
        <q-card-actions align="right">
          <q-btn flat no-caps label="Annuler" @click="giveDialogOpen = false" />
          <q-btn flat no-caps color="accent" label="Donner" :disable="!giveTarget" @click="submitGive" />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <!-- Item content viewer (réutilise MapPinViewer) -->
    <MapPinViewer v-model="itemViewerOpen" :pin="syntheticPin" />
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useDialogPluginComponent } from 'quasar';
import type { CharacterDto } from 'src/interfaces/api/world/characterDto';
import type { InventoryItemDto } from 'src/interfaces/api/inventory/inventoryItemDto';
import type { MapPinDto, MapPinType } from 'src/interfaces/api/map/mapPinDto';
import { InventoryStore } from 'src/stores/inventory';
import { api } from 'src/boot/axios';
import MapPinViewer from './MapPinViewer.vue';
import SimpleJdrCharacterSheet from 'src/game-systems/simple-jdr/SimpleJdrCharacterSheet.vue';

const props = defineProps<{
  character: CharacterDto;
  isMJ: boolean;
  currentUserId: string | null;
  campaignCharacters: CharacterDto[];
  gameSystemKey?: string | null;
}>();

defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide, onDialogCancel } = useDialogPluginComponent();

const inventoryStore = InventoryStore();
const tab = ref('infos');
const localSheetData = ref<string | null | undefined>(props.character.sheetData);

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

// Add / Edit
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

async function deleteItem(item: InventoryItemDto) {
  await inventoryStore.deleteItem(props.character.id, item.id);
}

// Item content viewer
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
    posX: 0,
    posY: 0,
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

// Give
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
.sheet-card {
  width: 420px;
  max-width: 95vw;
  background: #1e1e2e;
  color: #e0e0e0;
}
</style>
