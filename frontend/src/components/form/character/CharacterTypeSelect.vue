<template>
  <q-select
    ref="selectRef"
    :model-value="modelValue"
    :options="filteredOptions"
    :label="label"
    outlined dense dark color="primary"
    emit-value map-options
    :use-input="canCreate"
    input-debounce="0"
    :hint="canCreate ? t('character.typeSelect.createHint') : undefined"
    :error="!!createError"
    :error-message="createError"
    class="dialog-input"
    :rules="[(val) => !!val || requiredMessage]"
    @update:model-value="(v) => emit('update:modelValue', v)"
    @filter="onFilter"
    @new-value="onNewValue"
  >
    <template #prepend>
      <q-icon name="mdi-shape-outline" color="primary" size="18px" />
    </template>
    <!-- The world's owner renames / deletes their types right in the list -->
    <template #option="scope">
      <q-item v-bind="scope.itemProps">
        <q-item-section>{{ scope.opt.label }}</q-item-section>
        <q-item-section v-if="canCreate && scope.opt.own" side class="type-actions">
          <div class="row no-wrap items-center">
            <q-btn
              flat dense round size="sm"
              icon="mdi-pencil-outline"
              color="primary"
              :aria-label="t('characterTypes.renameLabel', { name: scope.opt.label })"
              @click.stop="onRename(scope.opt)"
            >
              <q-tooltip>{{ t('characterTypes.rename') }}</q-tooltip>
            </q-btn>
            <q-btn
              flat dense round size="sm"
              icon="mdi-delete-outline"
              color="negative"
              :aria-label="t('characterTypes.deleteLabel', { name: scope.opt.label })"
              @click.stop="onDelete(scope.opt)"
            >
              <q-tooltip>{{ t('common.tooltipDelete') }}</q-tooltip>
            </q-btn>
          </div>
        </q-item-section>
      </q-item>
    </template>
    <template #no-option>
      <q-item>
        <q-item-section class="text-grey-5 text-caption">
          {{ canCreate ? t('character.typeSelect.noneCanCreate') : t('character.typeSelect.noneOwner') }}
        </q-item-section>
      </q-item>
    </template>
  </q-select>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQuasar, type QSelect } from 'quasar';
import { CharacterTypeStore } from 'src/stores/characterType';
import { CampaignStore } from 'src/stores/campaign';
import { CharacterStore } from 'src/stores/character';
import { apiErrorMessage } from 'src/plugin/apiError';
import notify from 'src/plugin/notify';
import ConfirmDeleteDialog from 'src/components/form/ConfirmDeleteDialog.vue';
import CharacterTypeRenameDialog from './CharacterTypeRenameDialog.vue';
import CharacterTypeDeleteDialog from './CharacterTypeDeleteDialog.vue';

/**
 * Type of a character in the open campaign: the types of its world's owner (each account has its
 * own). The character's current type always stays in the list, whoever owns it (shared character).
 * The world's owner can type a new name and press Enter to create a type without leaving.
 */
const props = defineProps<{
  modelValue: string | null;
  label: string;
  requiredMessage: string;
  /** The character's type now, kept even if it is not one of the campaign's. */
  currentType?: { id: string; name: string | null } | null | undefined;
}>();
const emit = defineEmits<{ 'update:modelValue': [value: string | null] }>();

const { t } = useI18n();
const $q = useQuasar();
const typeStore = CharacterTypeStore();
const campaignStore = CampaignStore();
const selectRef = ref<QSelect | null>(null);
const needle = ref('');
const createError = ref('');

// Only the world's owner adds types to this campaign: they are their own.
const canCreate = computed(() => campaignStore.myRole === 'Owner');

interface TypeOption { label: string; value: string; own: boolean; count: number }

const options = computed<TypeOption[]>(() => {
  const list = typeStore.getCharacterTypes.map((ct) => ({ label: ct.name ?? '', value: ct.id, own: true, count: ct.characterCount ?? 0 }));
  const current = props.currentType;
  if (current && !list.some((o) => o.value === current.id)) list.push({ label: current.name ?? '', value: current.id, own: false, count: 0 });
  return list.sort((a, b) => a.label.localeCompare(b.label));
});

/** Characters show their type's name: reloaded after a rename or a replacement. */
async function reloadCharacters() {
  const campaignId = campaignStore.currentCampaignId;
  if (campaignId) await CharacterStore().fetchAllByCampaign(campaignId);
}

function onRename(opt: TypeOption) {
  selectRef.value?.hidePopup();
  $q.dialog({ component: CharacterTypeRenameDialog, componentProps: { typeId: opt.value, currentName: opt.label } })
    .onOk(() => {
      notify.doneNotify(t('characterTypes.renamed'));
      void reloadCharacters();
    });
}

async function remove(opt: TypeOption, replacementId?: string) {
  try {
    await typeStore.removeType(opt.value, replacementId);
    notify.doneNotify(t('characterTypes.deleted'));
    if (props.modelValue === opt.value) emit('update:modelValue', replacementId ?? null);
    if (replacementId) await reloadCharacters();
  } catch (error: unknown) {
    notify.errorNotify(apiErrorMessage(error));
  }
}

/** Unused: a plain confirmation. Used: its characters move to a type picked in the dialog. */
function onDelete(opt: TypeOption) {
  selectRef.value?.hidePopup();
  if (opt.count > 0) {
    const others = typeStore.getCharacterTypes.filter((ct) => ct.id !== opt.value);
    $q.dialog({
      component: CharacterTypeDeleteDialog,
      componentProps: { type: { id: opt.value, name: opt.label, characterCount: opt.count }, others },
    }).onOk((replacementId: string) => { void remove(opt, replacementId); });
    return;
  }
  $q.dialog({
    component: ConfirmDeleteDialog,
    componentProps: {
      title: t('characterTypes.deleteTitle'),
      message: t('characterTypes.deleteMsg', { name: opt.label }),
      confirmLabel: t('characterTypes.deleteBtn'),
    },
  }).onOk(() => { void remove(opt); });
}
const filteredOptions = computed(() =>
  needle.value ? options.value.filter((o) => o.label.toLowerCase().includes(needle.value)) : options.value,
);

function onFilter(val: string, update: (fn: () => void) => void) {
  update(() => { needle.value = val.trim().toLowerCase(); });
}

/** Enter on a name that is not in the list: creates the type, then picks it. */
async function onNewValue(val: string, done: () => void) {
  done();
  const name = val.trim();
  if (!name) return;
  createError.value = '';
  try {
    const created = await typeStore.createType(name);
    emit('update:modelValue', created.id);
    needle.value = '';
    selectRef.value?.updateInputValue('', true);
  } catch (error: unknown) {
    createError.value = apiErrorMessage(error);
  }
}
</script>
