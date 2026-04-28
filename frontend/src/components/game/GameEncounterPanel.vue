<template>
  <div class="encounter-panel">
    <!-- Header -->
    <q-card-section class="q-pb-xs encounter-header">
      <div class="row items-center q-gutter-sm">
        <q-icon name="mdi-shield-sword" color="primary" size="sm" />
        <div class="col text-subtitle2 text-cream">Rencontres</div>
        <q-btn
          dense flat round size="sm"
          icon="add" color="accent"
          @click="openCreateDialog"
        >
          <q-tooltip>Nouvelle rencontre</q-tooltip>
        </q-btn>
      </div>
    </q-card-section>

    <q-separator dark />

    <!-- Loading -->
    <div v-if="encounterStore.loading" class="column items-center q-pa-xl">
      <q-spinner color="accent" size="32px" />
    </div>

    <!-- Empty state -->
    <div
      v-else-if="encounterStore.templates.length === 0"
      class="column items-center justify-center text-center q-pa-xl empty-state"
    >
      <q-icon name="mdi-shield-sword" size="48px" color="grey-7" class="q-mb-md" />
      <div class="text-body2 text-muted q-mb-sm">Aucun template de rencontre.</div>
      <q-btn
        color="primary" no-caps
        icon="add" label="Créer une rencontre"
        @click="openCreateDialog"
      />
    </div>

    <!-- Template list -->
    <div v-else class="template-list">
      <div
        v-for="template in encounterStore.templates"
        :key="template.id"
        class="template-row"
      >
        <div class="template-info col">
          <div class="template-name text-caption text-cream">{{ template.name }}</div>
          <div class="template-count text-caption text-muted">
            {{ template.entries.reduce((s, e) => s + (e.count ?? 1), 0) }} token{{ template.entries.reduce((s, e) => s + (e.count ?? 1), 0) > 1 ? 's' : '' }}
            <span
              v-for="entry in template.entries.slice(0, 3)"
              :key="entry.id"
              class="q-ml-xs entry-chip"
            >{{ entry.characterName }}</span>
            <span v-if="template.entries.length > 3" class="text-muted">
              +{{ template.entries.length - 3 }}
            </span>
          </div>
        </div>

        <div class="template-actions">
          <q-btn
            flat round dense size="xs"
            icon="mdi-play-circle" color="positive"
            :loading="encounterStore.spawning"
            @click="onSpawn(template.id)"
          >
            <q-tooltip>Invoquer sur la carte</q-tooltip>
          </q-btn>
          <q-btn flat round dense size="xs" icon="edit" color="grey-5" @click="openEditDialog(template)">
            <q-tooltip>Modifier</q-tooltip>
          </q-btn>
          <q-btn flat round dense size="xs" icon="delete" color="negative" @click="onDelete(template)">
            <q-tooltip>Supprimer</q-tooltip>
          </q-btn>
        </div>
      </div>
    </div>

    <!-- Create / Edit dialog -->
    <q-dialog v-model="editorOpen" persistent>
      <q-card style="min-width: 400px; max-width: 520px; width: 100%" dark class="encounter-dialog">
        <q-card-section class="row items-center dialog-header">
          <q-icon name="mdi-shield-sword" color="primary" class="q-mr-sm" />
          <div class="text-subtitle1 text-cream">{{ editingTemplate ? 'Modifier' : 'Nouvelle' }} rencontre</div>
          <q-space />
          <q-btn flat round dense icon="close" color="grey-5" v-close-popup />
        </q-card-section>

        <q-separator dark />

        <q-card-section class="column q-gutter-md">
          <!-- Name -->
          <q-input
            v-model="form.name"
            label="Nom de la rencontre"
            dark outlined dense
            placeholder="Ex: Patrouille gobelin"
          />

          <!-- Character picker -->
          <div>
            <div class="text-caption text-muted q-mb-xs">Personnages ({{ form.entries.length }})</div>
            <q-select
              v-model="pickerValue"
              dark outlined dense
              :options="characterOptions"
              option-label="label"
              option-value="value"
              label="Ajouter un personnage"
              emit-value
              map-options
              @update:model-value="onAddCharacter"
            />
          </div>

          <!-- Entry list -->
          <div v-if="form.entries.length > 0" class="entry-list">
            <div
              v-for="(entry, idx) in form.entries"
              :key="entry.characterId"
              class="entry-row"
            >
              <q-avatar size="28px" :color="avatarColor(entry.characterName)" class="q-mr-sm">
                <img
                  v-if="getCharacterImage(entry.characterId)"
                  :src="getCharacterImage(entry.characterId) ?? undefined"
                />
                <span v-else class="avatar-letter-xs">{{ entry.characterName.charAt(0).toUpperCase() }}</span>
              </q-avatar>
              <span class="col text-caption text-cream ellipsis">{{ entry.characterName }}</span>
              <q-input
                v-model.number="entry.count"
                type="number"
                dense outlined dark
                :min="1" :max="20"
                style="width: 52px"
                class="q-mr-xs"
              >
                <q-tooltip>Nombre de tokens</q-tooltip>
              </q-input>
              <q-btn flat round dense size="xs" icon="close" color="grey-6" @click="removeEntry(idx)" />
            </div>
          </div>
          <div v-else class="text-caption text-muted text-center q-pa-sm">
            Aucun personnage ajouté.
          </div>
        </q-card-section>

        <q-card-actions align="right" class="dialog-footer">
          <q-btn flat label="Annuler" color="grey-6" v-close-popup />
          <q-btn
            color="primary"
            :label="editingTemplate ? 'Enregistrer' : 'Créer'"
            :disable="!formValid || saving"
            :loading="saving"
            @click="onSave"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { EncounterStore } from 'src/stores/encounterTemplate';
import { CharacterStore } from 'src/stores/character';
import { CampaignStore } from 'src/stores/campaign';
import type { EncounterTemplateDto } from 'src/interfaces/api/encounter/encounterTemplateDto';
import type { CreateEncounterTemplateEntryDto } from 'src/interfaces/api/encounter/createEncounterTemplateDto';
import { api } from 'src/boot/axios';
import dialog from 'src/plugin/dialog';

const props = defineProps<{ stageId: string | null }>();
const emit = defineEmits<{ (e: 'startSpawning', templateId: string): void }>();

const encounterStore = EncounterStore();
const characterStore = CharacterStore();
const campaignStore = CampaignStore();
const apiBase = api.defaults.baseURL;

onMounted(() => {
  if (campaignStore.currentCampaignId) {
    void encounterStore.fetchByCampaign(campaignStore.currentCampaignId);
  }
});

const CELL = 80;
const FORMATION: [number, number][] = [
  [0, 0], [1, 0], [-1, 0], [0, 1], [0, -1],
  [1, 1], [-1, 1], [1, -1], [-1, -1],
  [2, 0], [-2, 0], [0, 2], [0, -2],
];

function getFormationStep(includeCharId?: string): number {
  const ids = [...form.value.entries.map((e) => e.characterId)];
  if (includeCharId) ids.push(includeCharId);
  const maxCells = ids.reduce((max, id) => {
    const c = characterStore.getCharacters.find((ch) => ch.id === id);
    return Math.max(max, c?.tokenWidthCells ?? 1, c?.tokenHeightCells ?? 1);
  }, 1);
  return Math.max(maxCells, 1) * CELL;
}

function recomputeEntryOffsets(includeCharId?: string) {
  const step = getFormationStep(includeCharId);
  form.value.entries.forEach((e, i) => {
    const [ox, oy] = FORMATION[i % FORMATION.length] ?? [0, 0];
    e.offsetX = ox * step;
    e.offsetY = oy * step;
  });
}

// Editor state
const editorOpen = ref(false);
const editingTemplate = ref<EncounterTemplateDto | null>(null);
const saving = ref(false);

interface FormEntry extends CreateEncounterTemplateEntryDto {
  characterName: string;
  count: number;
}

const form = ref<{ name: string; entries: FormEntry[] }>({ name: '', entries: [] });
const pickerValue = ref<string | null>(null);

const formValid = computed(() => form.value.name.trim().length > 0 && form.value.entries.length > 0);

const characterOptions = computed(() =>
  characterStore.getCharacters
    .filter((c) => !form.value.entries.some((e) => e.characterId === c.id))
    .map((c) => ({ label: c.name, value: c.id })),
);

function avatarColor(name: string) {
  const COLORS = ['#b3261e', '#e55b13', '#d18a47', '#c9a227', '#7da63f', '#2d7a6e', '#4a6b9a', '#7b4fa6'];
  return COLORS[name.charCodeAt(0) % COLORS.length] ?? '#e55b13';
}

function getCharacterImage(characterId: string): string | null {
  const c = characterStore.getCharacters.find((ch) => ch.id === characterId);
  if (!c?.mediaFileId) return null;
  return `${apiBase}/media/file/${c.mediaFileId}?thumbnail=true`;
}

function onAddCharacter(characterId: string) {
  if (!characterId) return;
  pickerValue.value = null;
  const character = characterStore.getCharacters.find((c) => c.id === characterId);
  if (!character) return;
  const idx = form.value.entries.length;
  const step = getFormationStep(character.id);
  const [ox, oy] = FORMATION[idx % FORMATION.length] ?? [0, 0];
  form.value.entries.push({
    characterId: character.id,
    characterName: character.name,
    offsetX: ox * step,
    offsetY: oy * step,
    count: 1,
  });
  recomputeEntryOffsets();
}

function removeEntry(idx: number) {
  form.value.entries.splice(idx, 1);
  recomputeEntryOffsets();
}

function openCreateDialog() {
  editingTemplate.value = null;
  form.value = { name: '', entries: [] };
  editorOpen.value = true;
}

function openEditDialog(template: EncounterTemplateDto) {
  editingTemplate.value = template;
  form.value = {
    name: template.name,
    entries: template.entries.map((e) => ({
      characterId: e.characterId,
      characterName: e.characterName,
      offsetX: e.offsetX,
      offsetY: e.offsetY,
      count: e.count ?? 1,
    })),
  };
  editorOpen.value = true;
}

async function onSave() {
  if (!campaignStore.currentCampaignId) return;
  saving.value = true;
  try {
    const dto = {
      name: form.value.name,
      entries: form.value.entries.map((e) => ({
        characterId: e.characterId,
        offsetX: e.offsetX,
        offsetY: e.offsetY,
        count: e.count,
      })),
    };
    if (editingTemplate.value) {
      await encounterStore.update(campaignStore.currentCampaignId, editingTemplate.value.id, dto);
    } else {
      await encounterStore.create(campaignStore.currentCampaignId, dto);
    }
    editorOpen.value = false;
  } finally {
    saving.value = false;
  }
}

function onDelete(template: EncounterTemplateDto) {
  if (!campaignStore.currentCampaignId) return;
  dialog.showDialog(
    'Supprimer la rencontre',
    `Supprimer "${template.name}" ?`,
    'Supprimer',
    async () => {
      await encounterStore.delete(campaignStore.currentCampaignId!, template.id);
    },
    'Suppression...',
  );
}

function onSpawn(templateId: string) {
  if (!props.stageId) return;
  emit('startSpawning', templateId);
}
</script>

<style scoped lang="scss">
.encounter-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: rgba(13, 9, 6, 0.4);
}

.encounter-header {
  border-bottom: 1px solid rgba(229, 91, 19, 0.15);
}

.text-cream { color: #f0e4d2; }
.text-muted { color: #9a8878; }

.empty-state {
  flex: 1;
  color: #9a8878;
}

.template-list {
  flex: 1;
  overflow-y: auto;
  padding: 4px 0;

  &::-webkit-scrollbar { width: 4px; }
  &::-webkit-scrollbar-track { background: rgba(25, 15, 8, 0.4); }
  &::-webkit-scrollbar-thumb { background: rgba(229, 91, 19, 0.3); border-radius: 2px; }
}

.template-row {
  display: flex;
  align-items: center;
  padding: 10px 12px;
  border-bottom: 1px solid rgba(229, 91, 19, 0.06);
  transition: background 150ms ease;
  gap: 8px;

  &:hover {
    background: rgba(229, 91, 19, 0.04);
    .template-actions { opacity: 1; }
  }
}

.template-info {
  min-width: 0;
}

.template-name {
  font-size: 0.82rem;
  font-weight: 600;
  color: #f0e4d2;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.template-count {
  font-size: 0.72rem;
  color: #9a8878;
  margin-top: 2px;
}

.entry-chip {
  background: rgba(229, 91, 19, 0.12);
  border-radius: 4px;
  padding: 1px 5px;
  font-size: 0.68rem;
  color: #c8a070;
}

.template-actions {
  display: flex;
  gap: 2px;
  flex-shrink: 0;
  opacity: 0;
  transition: opacity 150ms ease;
}

.entry-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: 220px;
  overflow-y: auto;

  &::-webkit-scrollbar { width: 4px; }
  &::-webkit-scrollbar-thumb { background: rgba(229, 91, 19, 0.3); border-radius: 2px; }
}

.entry-row {
  display: flex;
  align-items: center;
  padding: 4px 8px;
  border-radius: 6px;
  background: rgba(229, 91, 19, 0.05);
  border: 1px solid rgba(229, 91, 19, 0.1);
}

.encounter-dialog {
  background: rgba(19, 12, 8, 0.97);
  border: 1px solid rgba(229, 91, 19, 0.25);
}

.dialog-header {
  background: rgba(229, 91, 19, 0.08);
}

.dialog-footer {
  background: rgba(229, 91, 19, 0.05);
  border-top: 1px solid rgba(229, 91, 19, 0.12);
}

.avatar-letter-xs {
  font-size: 0.7rem;
  font-weight: 700;
  color: #f0e4d2;
}

.ellipsis {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
