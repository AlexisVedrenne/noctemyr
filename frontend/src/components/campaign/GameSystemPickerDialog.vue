<template>
  <q-dialog v-model="open" @show="onShow">
    <div class="seuil-dialog seuil-dialog--wide system-picker" role="dialog" :aria-labelledby="titleId">
      <SeuilDialogHead
        :title="t('campaign.systemPicker.title')"
        :subtitle="t('campaign.systemPicker.subtitle')"
        :title-id="titleId"
        icon="mdi-dice-multiple-outline"
        @close="open = false"
      />

      <div class="system-picker-body">
        <!-- Left: the systems offered, searchable -->
        <section class="picker-list-col" :aria-label="t('campaign.systemPicker.listLabel')">
          <div class="picker-search">
            <q-icon name="mdi-magnify" size="18px" class="picker-search-icon" />
            <input
              v-model="search"
              type="search"
              class="picker-search-input"
              :placeholder="t('campaign.systemPicker.search')"
              :aria-label="t('campaign.systemPicker.search')"
              @keydown.down.prevent="focusList"
            />
          </div>
          <div v-if="genres.length > 1" class="picker-genres" role="group" :aria-label="t('campaign.form.systemGenres')">
            <button
              v-for="g in genres"
              :key="g"
              type="button"
              class="picker-genre"
              :aria-pressed="genre === g"
              @click="genre = genre === g ? null : g"
            >{{ g }}</button>
          </div>

          <ul
            v-if="filtered.length"
            ref="listEl"
            class="picker-list"
            role="listbox"
            tabindex="0"
            :aria-label="t('campaign.systemPicker.listLabel')"
            :aria-activedescendant="previewKey && filtered.some((s) => s.key === previewKey) ? optionId(previewKey) : undefined"
            @keydown="onListKey"
          >
            <li
              v-for="sys in filtered"
              :id="optionId(sys.key)"
              :key="sys.key"
              role="option"
              class="picker-option"
              :class="{ 'is-current': sys.key === selected }"
              :aria-selected="sys.key === previewKey"
              @click="preview(sys.key)"
              @dblclick="choose(sys.key)"
            >
              <img v-if="meta.logo(sys.key)" :src="meta.logo(sys.key)!" class="picker-option-logo" alt="" />
              <q-icon v-else name="mdi-dice-multiple-outline" size="32px" class="picker-option-logo" />
              <div class="picker-option-text">
                <div class="picker-option-name">
                  {{ gameSystemRegistry.getLabel(sys.key, sys.label) }}
                  <span v-if="sys.key === selected" class="picker-option-badge">{{ t('campaign.systemPicker.current') }}</span>
                </div>
                <div class="picker-option-summary">{{ meta.summary(sys.key) }}</div>
              </div>
            </li>
          </ul>
          <div v-else class="picker-empty">
            <p>{{ t('campaign.systemPicker.noMatch') }}</p>
            <q-btn flat no-caps :label="t('campaign.systemPicker.clearFilters')" @click="clearFilters" />
          </div>
        </section>

        <!-- Right: the system clicked, with its full rules -->
        <section v-if="previewSystem" class="picker-preview" :aria-label="gameSystemRegistry.getLabel(previewSystem.key, previewSystem.label)" aria-live="polite">
          <div class="picker-preview-head">
            <img v-if="meta.logo(previewSystem.key)" :src="meta.logo(previewSystem.key)!" class="picker-preview-logo" alt="" />
            <div class="picker-preview-intro">
              <h3 class="picker-preview-name">{{ gameSystemRegistry.getLabel(previewSystem.key, previewSystem.label) }}</h3>
              <p class="picker-preview-summary">{{ meta.summary(previewSystem.key) }}</p>
              <ul v-if="meta.genres(previewSystem.key).length" class="picker-preview-genres" :aria-label="t('campaign.form.systemGenres')">
                <li v-for="g in meta.genres(previewSystem.key)" :key="g">{{ g }}</li>
              </ul>
            </div>
          </div>
          <DocReader class="picker-rules" :markdown="markdown" :loading="loading" :error="error" />
        </section>
        <section v-else class="picker-preview picker-preview--empty">
          <p>{{ t('campaign.systemPicker.none') }}</p>
        </section>
      </div>

      <div class="seuil-dialog-foot">
        <q-btn flat no-caps class="seuil-dialog-cancel" :label="t('common.cancel')" @click="open = false" />
        <q-btn
          no-caps unelevated
          class="seuil-dialog-ok"
          :label="t('campaign.systemPicker.choose')"
          :disable="!previewSystem"
          @click="previewSystem && choose(previewSystem.key)"
        />
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, computed, nextTick, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { GameSystemStore } from 'src/stores/gameSystem';
import { gameSystemRegistry } from 'src/game-systems/core/GameSystemRegistry';
import { useSystemMeta } from 'src/game-systems/core/useSystemMeta';
import { useSystemRules } from 'src/game-systems/core/useSystemRules';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';
import DocReader from 'src/components/docs/DocReader.vue';

/**
 * Choice of a new campaign's game system: the systems offered on the left (search, genres),
 * the one clicked on the right with its logo, summary, genres and full rules.
 */
const props = defineProps<{ selected: string | null | undefined }>();
const emit = defineEmits<{ pick: [key: string] }>();
const open = defineModel<boolean>({ required: true });

const { t } = useI18n();
const meta = useSystemMeta();
const store = GameSystemStore();
const titleId = `system-picker-${Math.random().toString(36).slice(2, 8)}`;
const optionId = (key: string) => `${titleId}-${key}`;

const search = ref('');
const genre = ref<string | null>(null);
const previewKey = ref<string | null>(null);
const listEl = ref<HTMLElement | null>(null);

const systems = computed(() => store.visibleSystems);
const genres = computed(() => [...new Set(systems.value.flatMap((s) => meta.genres(s.key)))]);

function fold(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

const filtered = computed(() => {
  const q = fold(search.value.trim());
  return systems.value.filter((s) => {
    if (genre.value && !meta.genres(s.key).includes(genre.value)) return false;
    if (!q) return true;
    return fold([gameSystemRegistry.getLabel(s.key, s.label), meta.summary(s.key), ...meta.genres(s.key)].join(' ')).includes(q);
  });
});

const previewSystem = computed(() => systems.value.find((s) => s.key === previewKey.value) ?? null);
const { markdown, loading, error } = useSystemRules(previewKey, open);

// A genre that no longer exists (language changed) is dropped.
watch(genres, (list) => { if (genre.value && !list.includes(genre.value)) genre.value = null; });

function onShow() {
  search.value = '';
  genre.value = null;
  previewKey.value = systems.value.some((s) => s.key === props.selected)
    ? props.selected ?? null
    : systems.value[0]?.key ?? null;
  void nextTick(() => {
    listEl.value?.focus();
    scrollOptionIntoView();
  });
}

function preview(key: string) {
  previewKey.value = key;
  scrollOptionIntoView();
}

function scrollOptionIntoView() {
  if (!previewKey.value) return;
  document.getElementById(optionId(previewKey.value))?.scrollIntoView({ block: 'nearest' });
}

function choose(key: string) {
  emit('pick', key);
  open.value = false;
}

function focusList() {
  if (!filtered.value.some((s) => s.key === previewKey.value)) previewKey.value = filtered.value[0]?.key ?? previewKey.value;
  listEl.value?.focus();
}

function clearFilters() {
  search.value = '';
  genre.value = null;
}

/** Listbox keys (WAI-ARIA APG): arrows, Home / End move the preview, Enter chooses. */
function onListKey(e: KeyboardEvent) {
  const list = filtered.value;
  if (!list.length) return;
  const at = list.findIndex((s) => s.key === previewKey.value);
  let next = at;
  if (e.key === 'ArrowDown') next = Math.min(list.length - 1, at + 1);
  else if (e.key === 'ArrowUp') next = Math.max(0, at - 1);
  else if (e.key === 'Home') next = 0;
  else if (e.key === 'End') next = list.length - 1;
  else if (e.key === 'Enter' && previewSystem.value) { e.preventDefault(); choose(previewSystem.value.key); return; }
  else return;
  e.preventDefault();
  const sys = list[next < 0 ? 0 : next];
  if (sys) preview(sys.key);
}
</script>

<style scoped>
.seuil-dialog--wide.system-picker { width: min(1120px, calc(100vw - 32px)); height: 88vh; display: flex; flex-direction: column; }
.system-picker-body {
  flex: 1; min-height: 0;
  display: grid; grid-template-columns: 320px 1fr;
}

/* List */
.picker-list-col {
  display: flex; flex-direction: column; gap: 10px; min-height: 0;
  padding: 16px; border-right: 1px solid var(--sd-line-soft);
}
.picker-search { position: relative; display: flex; align-items: center; }
.picker-search-icon { position: absolute; left: 10px; color: var(--sd-ink-muted); pointer-events: none; }
.picker-search-input {
  width: 100%; padding: 8px 10px 8px 34px;
  border: 1px solid var(--sd-line); border-radius: 4px;
  background: rgba(4, 8, 15, 0.6); color: var(--sd-ink); font: inherit; font-size: 0.875rem;
}
.picker-search-input:focus,
.picker-search-input:focus-visible { outline: none; border-color: var(--sd-gold); box-shadow: 0 0 0 1px var(--sd-gold); }
.picker-genres { display: flex; flex-wrap: wrap; gap: 6px; }
.picker-genre {
  padding: 3px 10px; border: 1px solid var(--sd-line); border-radius: 999px;
  background: transparent; color: var(--sd-ink-muted); font: inherit; font-size: 0.75rem; cursor: pointer;
}
.picker-genre:hover { border-color: var(--sd-gold-line); color: var(--sd-ink); }
.picker-genre[aria-pressed="true"] { border-color: var(--sd-gold); background: var(--sd-gold); color: var(--sd-night-0); }
.picker-genre:focus-visible { outline: 2px solid var(--sd-gold); outline-offset: 2px; }

.picker-list {
  flex: 1; min-height: 0; overflow-y: auto; list-style: none; margin: 0; padding: 2px;
  display: flex; flex-direction: column; gap: 6px;
}
.picker-list:focus { outline: none; }
.picker-list:focus-visible .picker-option[aria-selected="true"] { outline: 2px solid var(--sd-gold); outline-offset: 1px; }
.picker-option {
  display: flex; gap: 12px; align-items: flex-start;
  padding: 10px; border: 1px solid var(--sd-line-soft); border-radius: 4px;
  background: rgba(4, 8, 15, 0.35); cursor: pointer;
  transition: border-color 0.15s, background-color 0.15s;
}
.picker-option:hover { border-color: var(--sd-line); }
.picker-option[aria-selected="true"] { border-color: var(--sd-gold-line); background: rgba(253, 200, 0, 0.07); box-shadow: inset 3px 0 0 var(--sd-gold); }
.picker-option-logo { width: 40px; height: 40px; flex-shrink: 0; color: var(--sd-gold); }
.picker-option-text { min-width: 0; }
.picker-option-name { display: flex; align-items: center; gap: 8px; color: var(--sd-ink); font-weight: 600; font-size: 0.9375rem; }
.picker-option-badge {
  padding: 0 6px; border-radius: 3px; background: var(--sd-gold); color: var(--sd-night-0);
  font-family: var(--sd-mono); font-size: 0.625rem; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase;
}
.picker-option-summary {
  margin-top: 3px; font-size: 0.78rem; line-height: 1.45; color: var(--sd-ink-muted);
  display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
}
.picker-empty { padding: 16px 4px; color: var(--sd-ink-muted); }
.picker-empty p { margin: 0 0 8px; }

/* Preview */
.picker-preview { display: flex; flex-direction: column; gap: 14px; min-height: 0; min-width: 0; padding: 16px 20px; }
.picker-preview--empty { justify-content: center; align-items: center; color: var(--sd-ink-muted); }
.picker-preview-head { display: flex; gap: 18px; align-items: flex-start; flex-shrink: 0; }
.picker-preview-logo { width: 96px; height: 96px; flex-shrink: 0; }
.picker-preview-intro { min-width: 0; }
.picker-preview-name { margin: 0; font-family: var(--sd-display); font-weight: 400; font-size: 1.6rem; line-height: 1.2; color: var(--sd-gold); }
.picker-preview-summary { margin: 6px 0 0; line-height: 1.6; color: var(--sd-ink); }
.picker-preview-genres { list-style: none; display: flex; flex-wrap: wrap; gap: 6px; margin: 10px 0 0; padding: 0; }
.picker-preview-genres li { padding: 2px 10px; border: 1px solid var(--sd-gold-line); border-radius: 999px; font-size: 0.75rem; color: var(--sd-gold); }
.picker-rules { flex: 1; border: 1px solid var(--sd-line-soft); border-radius: 4px; background: rgba(4, 8, 15, 0.4); }

/* Narrow screens: list on top, preview below */
@media (max-width: 760px) {
  .seuil-dialog--wide.system-picker { height: calc(100vh - 32px); }
  /* The window scrolls: list, then the system, then its rules at their own height. */
  .system-picker-body { display: block; overflow-y: auto; }
  .picker-preview { min-height: auto; }
  .picker-rules { flex: none; height: 70vh; }
  .picker-list-col { border-right: none; border-bottom: 1px solid var(--sd-line-soft); }
  .picker-list { max-height: 28vh; }
  .picker-preview-logo { width: 56px; height: 56px; }
  .picker-preview-name { font-size: 1.25rem; }
}

@media (prefers-reduced-motion: reduce) { .picker-option { transition: none; } }
</style>
