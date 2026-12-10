<template>
  <div class="types-manager">
    <p class="intro">{{ t('characterTypes.intro') }}</p>

    <!-- Add a type -->
    <q-form class="add-row" @submit="add">
      <q-input
        v-model="newName"
        :label="t('characterTypes.newLabel')"
        outlined dense dark
        color="primary"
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
        :label="t('characterTypes.add')"
        class="btn-add"
        :loading="adding"
        :disable="!newName.trim()"
      />
    </q-form>

    <div v-if="loading" class="state"><q-spinner-dots size="32px" color="primary" /></div>
    <div v-else-if="loadError" class="state" role="alert">
      <p>{{ loadError }}</p>
      <q-btn flat no-caps color="primary" icon="mdi-refresh" :label="t('characterTypes.retry')" @click="load" />
    </div>
    <ul v-else-if="types.length" class="types-list">
      <li v-for="type in types" :key="type.id" class="type-row">
        <q-form v-if="editingId === type.id" class="type-edit" @submit="rename(type)">
          <q-input
            v-model="editName"
            :aria-label="t('characterTypes.renameLabel', { name: type.name })"
            outlined dense dark autofocus
            color="primary"
            maxlength="50"
            class="edit-input"
            :error="!!editError"
            :error-message="editError"
            @update:model-value="editError = ''"
            @keydown.esc.stop.prevent="editingId = null"
          />
          <q-btn type="submit" flat dense no-caps color="primary" icon="mdi-check" :label="t('common.save')" :loading="saving" />
          <q-btn flat dense no-caps color="grey-5" :label="t('common.cancel')" @click="editingId = null" />
        </q-form>
        <template v-else>
          <div class="type-info">
            <div class="type-name">{{ type.name }}</div>
            <div class="type-usage">
              {{ type.characterCount ? t('characterTypes.usage', type.characterCount) : t('characterTypes.unused') }}
            </div>
          </div>
          <q-btn
            flat dense round
            color="primary"
            icon="mdi-pencil-outline"
            :aria-label="t('characterTypes.renameLabel', { name: type.name })"
            @click="startEdit(type)"
          >
            <q-tooltip>{{ t('characterTypes.rename') }}</q-tooltip>
          </q-btn>
          <q-btn
            flat dense round
            color="negative"
            icon="mdi-delete-outline"
            :aria-label="t('characterTypes.deleteLabel', { name: type.name })"
            @click="confirmDelete(type)"
          >
            <q-tooltip>{{ t('common.tooltipDelete') }}</q-tooltip>
          </q-btn>
        </template>
      </li>
    </ul>
    <div v-else class="state">{{ t('characterTypes.empty') }}</div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { Dialog } from 'quasar';
import { CharacterTypeStore } from 'src/stores/characterType';
import notify from 'src/plugin/notify';
import { apiErrorMessage } from 'src/plugin/apiError';
import type { CharacterTypeDto } from 'src/interfaces/api/world/characterTypeDto';
import ConfirmDeleteDialog from 'src/components/form/ConfirmDeleteDialog.vue';
import CharacterTypeDeleteDialog from './CharacterTypeDeleteDialog.vue';

/** The account's own character types: used in the campaigns of its worlds. */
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
    const name = newName.value.trim();
    await store.createType(name);
    notify.doneNotify(t('characterTypes.added', { name }));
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
    notify.doneNotify(t('characterTypes.renamed'));
  } catch (error: unknown) {
    editError.value = apiErrorMessage(error);
  } finally {
    saving.value = false;
  }
}

async function remove(type: CharacterTypeDto, replacementId?: string | null) {
  try {
    await store.removeType(type.id, replacementId);
    notify.doneNotify(t('characterTypes.deleted'));
  } catch (error: unknown) {
    notify.errorNotify(apiErrorMessage(error));
  }
}

/** Unused: a plain confirmation. Used: its characters move to a type picked in the dialog. */
function confirmDelete(type: CharacterTypeDto) {
  if (type.characterCount) {
    Dialog.create({
      component: CharacterTypeDeleteDialog,
      componentProps: { type, others: types.value.filter((o) => o.id !== type.id) },
    }).onOk((replacementId: string) => { void remove(type, replacementId); });
    return;
  }
  Dialog.create({
    component: ConfirmDeleteDialog,
    componentProps: {
      title: t('characterTypes.deleteTitle'),
      message: t('characterTypes.deleteMsg', { name: type.name }),
      confirmLabel: t('characterTypes.deleteBtn'),
    },
  }).onOk(() => { void remove(type); });
}

onMounted(load);
</script>

<style scoped>
.types-manager { display: flex; flex-direction: column; gap: 12px; }
.intro { margin: 0; font-size: 13px; line-height: 1.45; color: rgba(199, 210, 254, 0.8); }
.add-row { display: flex; gap: 8px; align-items: flex-start; }
.add-input { flex: 1; }
.btn-add {
  height: 40px;
  border-radius: 8px !important;
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%) !important;
  color: #fff !important;
  font-weight: 600 !important;
}
.state { padding: 20px 8px; text-align: center; font-size: 13px; color: rgba(199, 210, 254, 0.8); }
.types-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 320px;
  overflow-y: auto;
}
.type-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 10px 8px 14px;
  border-radius: 10px;
  border: 1px solid rgba(167, 139, 250, 0.14);
  background: rgba(255, 255, 255, 0.03);
}
.type-info { flex: 1; min-width: 0; }
.type-name { font-size: 14px; font-weight: 600; color: #EEF2FF; overflow-wrap: anywhere; }
.type-usage { font-size: 12px; color: rgba(199, 210, 254, 0.7); }
.type-edit { flex: 1; display: flex; align-items: flex-start; gap: 6px; flex-wrap: wrap; }
.edit-input { flex: 1; min-width: 160px; }
</style>
