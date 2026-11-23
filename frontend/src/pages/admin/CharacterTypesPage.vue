<template>
  <q-page class="char-types-page">
    <div class="page-orb page-orb--a" />

    <div class="page-header">
      <q-btn
        flat dense round
        icon="mdi-arrow-left"
        color="primary"
        :to="{ name: 'admin' }"
        :aria-label="t('admin.backToAdmin')"
        class="q-mr-sm"
      >
        <q-tooltip>{{ t('admin.backToAdmin') }}</q-tooltip>
      </q-btn>
      <div class="page-heading">
        <div class="page-eyebrow">{{ t('admin.home.title') }}</div>
        <h1 class="page-title">{{ t('admin.characterTypes.title') }}</h1>
        <p class="page-subtitle">{{ t('admin.characterTypes.subtitle') }}</p>
      </div>
    </div>

    <!-- Add a type -->
    <q-form class="add-row" @submit="add">
      <q-input
        v-model="newName"
        :label="t('admin.characterTypes.newLabel')"
        outlined dense
        maxlength="50"
        class="add-input"
        :error="!!addError"
        :error-message="addError"
        @update:model-value="addError = ''"
      />
      <q-btn
        type="submit"
        unelevated no-caps
        icon="mdi-plus"
        :label="t('admin.characterTypes.add')"
        class="btn-create"
        :loading="adding"
        :disable="!newName.trim()"
      />
    </q-form>

    <div v-if="loading" class="loading-state"><q-spinner-dots size="40px" color="primary" /></div>

    <div v-else-if="loadError" class="empty-state" role="alert">
      <q-icon name="mdi-alert-circle-outline" size="40px" color="negative" />
      <p>{{ loadError }}</p>
      <q-btn unelevated no-caps color="primary" icon="mdi-refresh" :label="t('admin.gameSystems.retry')" @click="load" />
    </div>

    <ul v-else-if="types.length" class="types-list">
      <li v-for="type in types" :key="type.id" class="type-row">
        <q-icon name="mdi-account-cog-outline" size="22px" class="type-icon" aria-hidden="true" />

        <q-form v-if="editingId === type.id" class="type-edit" @submit="rename(type)">
          <q-input
            v-model="editName"
            :aria-label="t('admin.characterTypes.renameLabel', { name: type.name })"
            outlined dense autofocus
            maxlength="50"
            class="edit-input"
            :error="!!editError"
            :error-message="editError"
            @update:model-value="editError = ''"
            @keydown.esc.stop.prevent="editingId = null"
          />
          <q-btn type="submit" flat dense no-caps color="primary" icon="mdi-check" :label="t('common.save')" :loading="saving" />
          <q-btn flat dense no-caps color="grey-8" :label="t('common.cancel')" @click="editingId = null" />
        </q-form>

        <template v-else>
          <div class="type-info">
            <div class="type-name">{{ type.name || t('admin.characterTypes.unnamed') }}</div>
            <div class="type-usage">
              {{ type.characterCount ? t('admin.characterTypes.usage', type.characterCount) : t('admin.characterTypes.unused') }}
            </div>
          </div>
          <div class="type-actions">
            <q-btn
              flat dense no-caps
              color="primary"
              icon="mdi-pencil-outline"
              :label="t('admin.characterTypes.rename')"
              :aria-label="t('admin.characterTypes.renameLabel', { name: type.name })"
              @click="startEdit(type)"
            />
            <q-btn
              flat dense no-caps
              color="negative"
              icon="mdi-delete-outline"
              :label="t('common.tooltipDelete')"
              :aria-label="t('admin.characterTypes.deleteLabel', { name: type.name })"
              :disable="!!type.characterCount"
              @click="confirmDelete(type)"
            >
              <q-tooltip v-if="type.characterCount">{{ t('admin.characterTypes.deleteBlocked') }}</q-tooltip>
            </q-btn>
          </div>
        </template>
      </li>
    </ul>

    <div v-else class="empty-state">
      <q-icon name="mdi-account-cog-outline" size="40px" color="grey-6" />
      <p>{{ t('admin.characterTypes.empty') }}</p>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { CharacterTypeStore } from 'src/stores/characterType';
import notify from 'src/plugin/notify';
import dialog from 'src/plugin/dialog';
import { apiErrorMessage } from 'src/plugin/apiError';
import type { CharacterTypeDto } from 'src/interfaces/api/world/characterTypeDto';

const { t } = useI18n();
const store = CharacterTypeStore();

const types = computed(() => [...store.characterTypes].sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '')));
const loading = ref(false);
const loadError = ref('');
const newName = ref('');
const addError = ref('');
const adding = ref(false);
const editingId = ref<string | null>(null);
const editName = ref('');
const editError = ref('');
const saving = ref(false);

async function load() {
  loading.value = true;
  loadError.value = '';
  try {
    await store.load();
  } catch (error: unknown) {
    loadError.value = apiErrorMessage(error);
  } finally {
    loading.value = false;
  }
}

async function add() {
  adding.value = true;
  addError.value = '';
  try {
    await store.createType(newName.value.trim());
    notify.doneNotify(t('admin.characterTypes.added', { name: newName.value.trim() }));
    newName.value = '';
  } catch (error: unknown) {
    // Keep the name: the message says what to change.
    addError.value = apiErrorMessage(error);
  } finally {
    adding.value = false;
  }
}

function startEdit(type: CharacterTypeDto) {
  editingId.value = type.id;
  editName.value = type.name ?? '';
  editError.value = '';
}

async function rename(type: CharacterTypeDto) {
  if (editName.value.trim() === (type.name ?? '')) { editingId.value = null; return; }
  saving.value = true;
  try {
    await store.renameType(type.id, editName.value.trim());
    editingId.value = null;
    notify.doneNotify(t('admin.characterTypes.renamed'));
  } catch (error: unknown) {
    editError.value = apiErrorMessage(error);
  } finally {
    saving.value = false;
  }
}

function confirmDelete(type: CharacterTypeDto) {
  dialog.showDialog(
    t('admin.characterTypes.deleteTitle'),
    t('admin.characterTypes.deleteMsg', { name: type.name }),
    t('common.tooltipDelete'),
    async () => {
      try {
        await store.removeType(type.id);
        notify.doneNotify(t('admin.characterTypes.deleted'));
      } catch (error: unknown) {
        notify.errorNotify(apiErrorMessage(error));
      }
    },
  );
}

onMounted(load);
</script>

<style scoped>
.char-types-page {
  position: relative;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
  overflow: hidden;
}
.page-orb {
  position: fixed; border-radius: 50%; pointer-events: none; z-index: 0;
}
.page-orb--a {
  top: 20%; right: -100px; width: 400px; height: 320px;
  background: radial-gradient(ellipse, rgba(99, 102, 241, 0.07) 0%, transparent 70%);
}

.page-header { position: relative; z-index: 1; display: flex; align-items: center; gap: 4px; }
.page-heading { flex: 1; min-width: 0; }
.page-eyebrow {
  font-family: 'Inter', sans-serif; font-size: 11px; font-weight: 500;
  text-transform: uppercase; letter-spacing: 0.1em; color: #6B7280; line-height: 1;
}
.page-title { font-family: 'Gloock', serif; font-size: 1.8rem; font-weight: 400; color: #1E1B4B; margin: 2px 0 0; line-height: 1.2; }
.page-subtitle { margin: 4px 0 0; font-family: 'Inter', sans-serif; font-size: 13px; color: #4B5563; max-width: 720px; }

.add-row {
  position: relative; z-index: 1;
  display: flex; gap: 10px; align-items: flex-start; max-width: 560px;
}
.add-input { flex: 1; }
.add-input :deep(.q-field__control), .edit-input :deep(.q-field__control) { background: rgba(255, 255, 255, 0.9); border-radius: 8px; }
/* Light card under Quasar's dark mode: set text and label colours explicitly. */
.add-input :deep(.q-field__native), .edit-input :deep(.q-field__native) { color: #1E1B4B; }
.char-types-page .add-input :deep(.q-field__label) { color: #4B5563; }
.add-input :deep(.q-field__counter), .edit-input :deep(.q-field__counter) { color: #6B7280; }
.add-input :deep(.q-field__control:before), .edit-input :deep(.q-field__control:before) { border-color: rgba(99, 102, 241, 0.30); }
.btn-create {
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%) !important;
  color: #fff !important; font-weight: 500 !important;
  box-shadow: 0 4px 14px rgba(99,102,241,0.30) !important;
  border-radius: 8px !important; height: 40px;
}

.loading-state { display: flex; justify-content: center; padding: 48px; }

.types-list {
  position: relative; z-index: 1;
  list-style: none; margin: 0; padding: 0;
  display: flex; flex-direction: column; gap: 8px; max-width: 760px;
}
.type-row {
  display: flex; align-items: center; gap: 14px;
  padding: 12px 16px;
  background: rgba(255, 255, 255, 0.85);
  border: 1px solid rgba(99, 102, 241, 0.10);
  box-shadow: 0 2px 8px rgba(99, 102, 241, 0.05);
  border-radius: 12px;
}
.type-icon { color: #6366F1; flex-shrink: 0; }
.type-info { flex: 1; min-width: 0; }
.type-name { font-family: 'Inter', sans-serif; font-size: 15px; font-weight: 600; color: #1E1B4B; overflow-wrap: anywhere; }
.type-usage { font-family: 'Inter', sans-serif; font-size: 12px; color: #4B5563; }
.type-actions { display: flex; gap: 8px; flex-shrink: 0; }
.type-edit { flex: 1; display: flex; align-items: flex-start; gap: 8px; flex-wrap: wrap; }
.edit-input { flex: 1; min-width: 180px; }

.empty-state {
  display: flex; flex-direction: column; align-items: center; gap: 10px;
  padding: 48px 16px; color: #4B5563; font-family: 'Inter', sans-serif; font-size: 14px; text-align: center;
}

@media (max-width: 599px) {
  .char-types-page { padding: 12px; gap: 14px; }
  .type-row { flex-wrap: wrap; }
  .type-actions { width: 100%; justify-content: flex-end; }
}
</style>
