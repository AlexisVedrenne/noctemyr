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
import type { QSelect } from 'quasar';
import { CharacterTypeStore } from 'src/stores/characterType';
import { CampaignStore } from 'src/stores/campaign';
import { apiErrorMessage } from 'src/plugin/apiError';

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
const typeStore = CharacterTypeStore();
const campaignStore = CampaignStore();
const selectRef = ref<QSelect | null>(null);
const needle = ref('');
const createError = ref('');

// Only the world's owner adds types to this campaign: they are their own.
const canCreate = computed(() => campaignStore.myRole === 'Owner');

const options = computed(() => {
  const list = typeStore.getCharacterTypes.map((ct) => ({ label: ct.name ?? '', value: ct.id }));
  const current = props.currentType;
  if (current && !list.some((o) => o.value === current.id)) list.push({ label: current.name ?? '', value: current.id });
  return list.sort((a, b) => a.label.localeCompare(b.label));
});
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
