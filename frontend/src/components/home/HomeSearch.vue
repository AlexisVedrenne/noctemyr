<template>
  <div class="home-search">
    <label :for="inputId" class="sr-only">{{ t('home.search.label') }}</label>
    <q-select
      ref="selectRef"
      :model-value="null"
      :options="results"
      :for="inputId"
      use-input
      hide-selected
      hide-dropdown-icon
      input-debounce="0"
      dense
      outlined
      dark
      behavior="menu"
      :placeholder="t('home.search.placeholder')"
      popup-content-class="home-search-menu"
      @filter="onFilter"
      @update:model-value="onPick"
    >
      <template #prepend><q-icon name="mdi-magnify" size="20px" /></template>
      <template #append><kbd aria-hidden="true">/</kbd></template>
      <template #option="scope">
        <q-item v-bind="scope.itemProps">
          <q-item-section avatar><q-icon :name="scope.opt.icon" color="primary" /></q-item-section>
          <q-item-section>
            <q-item-label>{{ scope.opt.label }}</q-item-label>
            <q-item-label caption>{{ scope.opt.caption }}</q-item-label>
          </q-item-section>
        </q-item>
      </template>
      <template #no-option>
        <q-item><q-item-section class="text-grey-5">{{ t('home.search.none') }}</q-item-section></q-item>
      </template>
    </q-select>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { QSelect } from 'quasar';
import { fold } from './homeModel';

export interface SearchEntry {
  kind: 'campaign' | 'world' | 'character';
  id: string;
  label: string;
  caption: string;
  icon: string;
}

const props = defineProps<{ entries: SearchEntry[] }>();
const emit = defineEmits<{ pick: [entry: SearchEntry] }>();

const MAX_RESULTS = 8;
const { t } = useI18n();
const inputId = `home-search-${Math.random().toString(36).slice(2, 8)}`;
const selectRef = ref<QSelect | null>(null);
const results = ref<SearchEntry[]>([]);

function onFilter(val: string, update: (fn: () => void) => void, abort: () => void) {
  const q = fold(val.trim());
  if (!q) { abort(); return; }
  update(() => {
    results.value = props.entries.filter((e) => fold(e.label).includes(q)).slice(0, MAX_RESULTS);
  });
}

function onPick(entry: SearchEntry | null) {
  if (!entry) return;
  selectRef.value?.updateInputValue('', true);
  selectRef.value?.blur();
  emit('pick', entry);
}

// "/" focuses the search, as on many sites (not while typing elsewhere).
function onKey(e: KeyboardEvent) {
  if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
  const el = document.activeElement as HTMLElement | null;
  if (el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))) return;
  if (document.querySelector('.q-dialog')) return;
  e.preventDefault();
  selectRef.value?.focus();
}
onMounted(() => document.addEventListener('keydown', onKey));
onBeforeUnmount(() => document.removeEventListener('keydown', onKey));
</script>

<style scoped>
.home-search { width: 320px; }
.home-search :deep(.q-field__control) { background: rgba(4, 8, 15, 0.82); min-height: 44px; }
.home-search :deep(.q-field__control::before) { border-color: var(--line-soft); }
.home-search :deep(.q-field--focused .q-field__control::after) { border-color: var(--gold); }
.home-search :deep(.q-field__prepend .q-icon) { color: var(--ink-muted); }
.home-search :deep(input) { color: var(--ink); font-family: var(--font-mono); }
.home-search :deep(input::placeholder) { color: var(--ink-muted); opacity: 1; }
kbd { font-family: var(--font-mono); font-size: 0.75rem; color: var(--ink-muted); border: 1px solid var(--line-soft); border-radius: 4px; padding: 0 6px; }
.sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }
</style>
