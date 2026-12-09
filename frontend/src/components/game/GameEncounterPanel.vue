<template>
  <div class="encounter-panel">
    <!-- Header -->
    <div class="panel-header">
      <q-icon name="mdi-shield-sword" color="primary" size="18px" />
      <div class="panel-title">{{ $t('game.encounterPanel.title') }}</div>
      <q-btn
        dense flat round size="sm"
        icon="mdi-plus" color="primary"
        :aria-label="$t('game.encounterPanel.tooltipNew')"
        @click="openCreateDialog"
      >
        <q-tooltip>{{ $t('game.encounterPanel.tooltipNew') }}</q-tooltip>
      </q-btn>
    </div>

    <!-- Loading -->
    <div v-if="encounterStore.loading" class="empty-state">
      <q-spinner color="primary" size="28px" />
    </div>

    <!-- Empty state -->
    <div v-else-if="encounterStore.templates.length === 0" class="empty-state">
      <q-icon name="mdi-shield-sword" size="44px" class="empty-icon" />
      <div class="empty-text">{{ $t('game.encounterPanel.emptyText') }}</div>
      <q-btn
        no-caps unelevated
        icon="mdi-plus" :label="$t('game.encounterPanel.createFirstBtn')"
        class="btn-create-first"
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
          <div class="template-name">{{ template.name }}</div>
          <div class="template-meta">
            {{ $t('game.encounterPanel.tokenCount', tokenTotal(template)) }}
            <span
              v-for="entry in template.entries.slice(0, 3)"
              :key="entry.id"
              class="entry-chip"
            >{{ entry.characterName }}</span>
            <span v-if="template.entries.length > 3" class="meta-more">
              +{{ template.entries.length - 3 }}
            </span>
          </div>
        </div>
        <div class="template-actions">
          <q-btn
            flat round dense size="xs"
            icon="mdi-play-circle-outline" color="green-4"
            :disable="!stageId"
            :loading="encounterStore.spawning && spawningId === template.id"
            :aria-label="$t('game.encounterPanel.spawnName', { name: template.name })"
            @click="onSpawn(template.id)"
          >
            <q-tooltip>{{ $t('game.encounterPanel.tooltipSpawn') }}</q-tooltip>
          </q-btn>
          <q-btn
            flat round dense size="xs" icon="mdi-pencil-outline" color="blue-grey-4"
            :aria-label="$t('game.encounterPanel.editName', { name: template.name })"
            @click="openEditDialog(template)"
          >
            <q-tooltip>{{ $t('common.tooltipEdit') }}</q-tooltip>
          </q-btn>
          <q-btn
            flat round dense size="xs" icon="mdi-delete-outline" color="red-4"
            :aria-label="$t('game.encounterPanel.deleteName', { name: template.name })"
            @click="onDelete(template)"
          >
            <q-tooltip>{{ $t('common.tooltipDelete') }}</q-tooltip>
          </q-btn>
        </div>
      </div>
    </div>

    <!-- Create / Edit dialog -->
    <q-dialog v-model="editorOpen" persistent>
      <div class="encounter-dialog">
        <div class="header-bar" />
        <div class="dialog-header">
          <div class="header-icon">
            <q-icon name="mdi-shield-sword" size="15px" />
          </div>
          <div class="header-title">
            {{ $t(editingTemplate ? 'game.encounterPanel.dialog.titleEdit' : 'game.encounterPanel.dialog.titleCreate') }}
          </div>
          <q-btn
            flat round dense icon="mdi-close" color="white" size="sm"
            :aria-label="$t('common.close')"
            @click="requestClose"
          />
        </div>

        <div class="dialog-body">
          <!-- Name -->
          <q-input
            v-model="form.name"
            :label="$t('game.encounterPanel.dialog.nameLabel')"
            outlined dense dark color="primary"
            class="dialog-input"
            maxlength="100"
            :placeholder="$t('game.encounterPanel.dialog.namePlaceholder')"
          >
            <template #prepend>
              <q-icon name="mdi-tag-outline" color="primary" size="18px" />
            </template>
          </q-input>

          <!-- Character picker -->
          <div>
            <div class="field-label">{{ $t('game.encounterPanel.dialog.charactersLabel', { count: form.entries.length }) }}</div>
            <q-select
              v-model="pickerValue"
              outlined dense dark color="primary"
              :options="characterOptions"
              option-label="label"
              option-value="value"
              :label="$t('game.encounterPanel.dialog.addCharacterLabel')"
              emit-value map-options
              class="dialog-input"
              @update:model-value="onAddCharacter"
            >
              <template #prepend>
                <q-icon name="mdi-account-plus-outline" color="primary" size="18px" />
              </template>
            </q-select>
          </div>

          <!-- Entry list -->
          <div v-if="form.entries.length > 0" class="entry-list">
            <div
              v-for="(entry, idx) in form.entries"
              :key="entry.characterId"
              class="entry-row"
            >
              <q-avatar size="26px" :color="avatarColor(entry.characterName)">
                <img
                  v-if="getCharacterImage(entry.characterId)"
                  :src="getCharacterImage(entry.characterId) ?? undefined"
                  alt=""
                />
                <span v-else class="avatar-letter-xs">{{ entry.characterName.charAt(0).toUpperCase() }}</span>
              </q-avatar>
              <span class="col entry-name ellipsis">{{ entry.characterName }}</span>
              <q-input
                v-model.number="entry.count"
                type="number"
                dense outlined dark color="primary"
                :min="1" :max="MAX_TOKENS"
                :error="!countValid(entry.count)"
                hide-bottom-space
                :aria-label="$t('game.encounterPanel.dialog.countName', { name: entry.characterName })"
                class="entry-count-input dialog-input"
              >
                <q-tooltip>{{ $t('game.encounterPanel.dialog.tooltipTokenCount') }}</q-tooltip>
              </q-input>
              <q-btn
                flat round dense size="xs" icon="mdi-close" color="blue-grey-4"
                :aria-label="$t('game.encounterPanel.dialog.removeName', { name: entry.characterName })"
                @click="removeEntry(idx)"
              />
            </div>
          </div>
          <div v-else class="no-entries">
            {{ $t('game.encounterPanel.dialog.noEntries') }}
          </div>
          <div v-if="!countsValid" class="count-hint">
            {{ $t('game.encounterPanel.dialog.countRange', { max: MAX_TOKENS }) }}
          </div>
        </div>

        <div v-if="error" class="dialog-error" role="alert">
          <q-icon name="mdi-alert-circle-outline" size="16px" />
          <span>{{ error }}</span>
        </div>

        <div class="dialog-footer">
          <button type="button" class="btn-cancel" @click="requestClose">{{ $t('common.cancel') }}</button>
          <q-btn
            :label="editingTemplate ? $t('common.save') : $t('game.encounterPanel.dialog.createBtn')"
            :icon="editingTemplate ? 'mdi-content-save-outline' : 'mdi-plus'"
            no-caps
            class="btn-submit"
            :disable="!formValid || saving"
            :loading="saving"
            @click="onSave"
          />
        </div>
      </div>
    </q-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { Dialog } from 'quasar';
import { EncounterStore } from 'src/stores/encounterTemplate';
import { CharacterStore } from 'src/stores/character';
import { CampaignStore } from 'src/stores/campaign';
import type { EncounterTemplateDto } from 'src/interfaces/api/encounter/encounterTemplateDto';
import type { CreateEncounterTemplateEntryDto } from 'src/interfaces/api/encounter/createEncounterTemplateDto';
import dialog from 'src/plugin/dialog';
import notify from 'src/plugin/notify';
import { apiErrorMessage } from 'src/plugin/apiError';
import { mediaUrl } from 'src/utils/mediaUrl';
import { useEscapeToCancel } from 'src/composables/useEscapeToCancel';
import ConfirmDeleteDialog from 'src/components/form/ConfirmDeleteDialog.vue';

const props = defineProps<{ stageId: string | null }>();
const { t: $t } = useI18n();
const emit = defineEmits<{ (e: 'startSpawning', templateId: string): void }>();

const encounterStore = EncounterStore();
const characterStore = CharacterStore();
const campaignStore = CampaignStore();

/** Same limit as the server (EncounterService.MaxTokensPerEntry). */
const MAX_TOKENS = 20;

onMounted(() => {
  if (campaignStore.currentCampaignId) {
    void encounterStore.fetchByCampaign(campaignStore.currentCampaignId);
  }
});

function tokenTotal(template: EncounterTemplateDto) {
  return template.entries.reduce((s, e) => s + (e.count ?? 1), 0);
}

// Editor state
const editorOpen = ref(false);
const editingTemplate = ref<EncounterTemplateDto | null>(null);
const saving = ref(false);
const error = ref('');

interface FormEntry extends CreateEncounterTemplateEntryDto {
  characterName: string;
}

const form = ref<{ name: string; entries: FormEntry[] }>({ name: '', entries: [] });
const pickerValue = ref<string | null>(null);

const countValid = (n: unknown) => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= MAX_TOKENS;
const countsValid = computed(() => form.value.entries.every((e) => countValid(e.count)));
const formValid = computed(() =>
  form.value.name.trim().length > 0 && form.value.entries.length > 0 && countsValid.value,
);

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
  return mediaUrl(c.mediaFileId, true);
}

function onAddCharacter(characterId: string) {
  if (!characterId) return;
  pickerValue.value = null;
  const character = characterStore.getCharacters.find((c) => c.id === characterId);
  if (!character) return;
  form.value.entries.push({ characterId: character.id, characterName: character.name, count: 1 });
}

function removeEntry(idx: number) {
  form.value.entries.splice(idx, 1);
}

// What the dialog opened with: closing after a change asks before dropping it.
let initial = '';
const snapshot = () => JSON.stringify(form.value);

function openEditor(template: EncounterTemplateDto | null) {
  editingTemplate.value = template;
  form.value = {
    name: template?.name ?? '',
    entries: (template?.entries ?? []).map((e) => ({
      characterId: e.characterId,
      characterName: e.characterName,
      count: e.count ?? 1,
    })),
  };
  error.value = '';
  initial = snapshot();
  editorOpen.value = true;
}

function openCreateDialog() {
  openEditor(null);
}

function openEditDialog(template: EncounterTemplateDto) {
  openEditor(template);
}

const confirming = ref(false);
/** Cancel, the cross or Escape: asks first when something was changed. */
function requestClose() {
  if (saving.value) return;
  if (snapshot() === initial) { editorOpen.value = false; return; }
  confirming.value = true;
  dialog.showDialog($t('common.discardTitle'), $t('common.discardMsg'), $t('common.discardBtn'),
    () => { confirming.value = false; editorOpen.value = false; }, undefined, $t('common.cancel'),
    () => { confirming.value = false; });
}

// Escape (the dialog is persistent): not while the character list or the discard question is open.
useEscapeToCancel(
  () => requestClose(),
  () => !editorOpen.value || confirming.value || !!document.querySelector('.q-menu'),
);

/** Saves; a refusal or a failure stays in the dialog, with what was entered. */
async function onSave() {
  const campaignId = campaignStore.currentCampaignId;
  if (!campaignId || !formValid.value) return;
  error.value = '';
  saving.value = true;
  try {
    const dto = {
      name: form.value.name.trim(),
      entries: form.value.entries.map((e) => ({ characterId: e.characterId, count: e.count })),
    };
    if (editingTemplate.value) {
      await encounterStore.update(campaignId, editingTemplate.value.id, dto);
    } else {
      await encounterStore.create(campaignId, dto);
    }
    editorOpen.value = false;
  } catch (e: unknown) {
    error.value = apiErrorMessage(e);
  } finally {
    saving.value = false;
  }
}

function onDelete(template: EncounterTemplateDto) {
  const campaignId = campaignStore.currentCampaignId;
  if (!campaignId) return;
  Dialog.create({
    component: ConfirmDeleteDialog,
    componentProps: {
      title: $t('game.encounterPanel.deleteDialog.title'),
      message: $t('game.encounterPanel.deleteDialog.msg', { name: template.name }),
      confirmLabel: $t('common.tooltipDelete'),
    },
  }).onOk(() => {
    void encounterStore.delete(campaignId, template.id)
      .catch((e: unknown) => notify.errorNotify(apiErrorMessage(e)));
  });
}

const spawningId = ref<string | null>(null);
function onSpawn(templateId: string) {
  if (!props.stageId) return;
  spawningId.value = templateId;
  emit('startSpawning', templateId);
}
</script>

<style scoped lang="scss">
/* ── Panel ───────────────────────────────────────────────── */
.encounter-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: rgba(15, 14, 26, 0.85);
}

.panel-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 14px 10px;
  border-bottom: 1px solid rgba(99, 102, 241, 0.14);
  flex-shrink: 0;
}

.panel-title {
  flex: 1;
  font-size: 13px;
  font-weight: 600;
  color: #EEF2FF;
  letter-spacing: 0.01em;
}

/* ── Empty / loading ────────────────────────────────────── */
.empty-state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 32px;
  gap: 10px;
}

.empty-icon { color: rgba(99, 102, 241, 0.30); }

.empty-text {
  font-size: 13px;
  color: #A5B4FC;
}

.btn-create-first {
  background: rgba(99, 102, 241, 0.15) !important;
  color: #818CF8 !important;
  border: 1px solid rgba(99, 102, 241, 0.30) !important;
  border-radius: 8px !important;
  font-size: 12px !important;
  padding: 6px 14px !important;
  margin-top: 4px;
}

/* ── Template list ──────────────────────────────────────── */
.template-list {
  flex: 1;
  overflow-y: auto;
  padding: 4px 0;

  &::-webkit-scrollbar { width: 3px; }
  &::-webkit-scrollbar-track { background: transparent; }
  &::-webkit-scrollbar-thumb { background: rgba(99, 102, 241, 0.25); border-radius: 2px; }
}

.template-row {
  display: flex;
  align-items: center;
  padding: 10px 12px;
  border-bottom: 1px solid rgba(99, 102, 241, 0.06);
  transition: background 150ms ease;
  gap: 8px;

  &:hover {
    background: rgba(99, 102, 241, 0.04);
  }
}

.template-info { min-width: 0; }

.template-name {
  font-size: 12px;
  font-weight: 600;
  color: #EEF2FF;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.template-meta {
  font-size: 10px;
  color: #A5B4FC;
  margin-top: 2px;
  display: flex;
  align-items: center;
  gap: 3px;
  flex-wrap: wrap;
}

.entry-chip {
  background: rgba(99, 102, 241, 0.12);
  border: 1px solid rgba(99, 102, 241, 0.20);
  border-radius: 4px;
  padding: 0 5px;
  font-size: 9px;
  color: #A5B4FC;
}

.meta-more {
  color: #A5B4FC;
  font-size: 9px;
}

.template-actions {
  display: flex;
  gap: 2px;
  flex-shrink: 0;
}

/* ── Dialog ─────────────────────────────────────────────── */
.encounter-dialog {
  width: 500px;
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

  &::-webkit-scrollbar { width: 3px; }
  &::-webkit-scrollbar-track { background: transparent; }
  &::-webkit-scrollbar-thumb { background: rgba(99, 102, 241, 0.25); border-radius: 2px; }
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

.field-label {
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: rgba(165, 180, 252, 0.55);
  margin-bottom: 6px;
}

/* ── Entry list ─────────────────────────────────────────── */
.entry-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: 220px;
  overflow-y: auto;

  &::-webkit-scrollbar { width: 3px; }
  &::-webkit-scrollbar-thumb { background: rgba(99, 102, 241, 0.25); border-radius: 2px; }
}

.entry-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 8px;
  border-radius: 8px;
  background: rgba(99, 102, 241, 0.06);
  border: 1px solid rgba(99, 102, 241, 0.12);
}

.entry-name {
  font-size: 12px;
  color: #EEF2FF;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.entry-count-input {
  width: 60px !important;
  flex-shrink: 0;
}

.no-entries {
  font-size: 12px;
  color: #A5B4FC;
  text-align: center;
  padding: 12px;
  border: 1px dashed rgba(99, 102, 241, 0.15);
  border-radius: 8px;
}

/* ── Buttons ────────────────────────────────────────────── */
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

  &:hover { color: rgba(165, 180, 252, 0.90); background: rgba(255, 255, 255, 0.05); }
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

/* ── Inputs ─────────────────────────────────────────────── */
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
  :deep(.q-select__dropdown-icon) { color: rgba(165, 180, 252, 0.45); }
}

/* ── Misc ───────────────────────────────────────────────── */
.avatar-letter-xs {
  font-size: 0.70rem;
  font-weight: 700;
  color: #f0e4d2;
}

.ellipsis {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ── Count range and save error ─────────────────────────── */
.count-hint {
  font-size: 12px;
  color: #FECACA;
}

.dialog-error {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 20px 4px;
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px solid rgba(248, 113, 113, 0.45);
  background: rgba(127, 29, 29, 0.35);
  color: #FECACA;
  font-size: 13px;
}
</style>
