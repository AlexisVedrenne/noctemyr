<template>
  <div ref="rootRef" class="jp">
    <Transition name="sg-swap" mode="out-in" @after-enter="onAfterEnter">
      <!-- ── List ─────────────────────────────────────────── -->
      <div v-if="!reading" key="list" class="jp-view">
        <div class="jp-tools">
          <label class="jp-search">
            <q-icon name="mdi-magnify" size="18px" class="jp-search-icon" />
            <input
              v-model="search"
              type="search"
              :placeholder="t('game.journalPanel.searchPlaceholder')"
              :aria-label="t('game.journalPanel.searchPlaceholder')"
            />
            <button v-if="search" type="button" class="jp-clear" :aria-label="t('game.scenesPanel.clearSearch')" @click="search = ''">
              <q-icon name="mdi-close" size="16px" />
            </button>
          </label>
          <button v-if="isMJ" type="button" class="jp-create" :aria-label="t('game.journalPanel.newEntry')" @click="openCreate">
            <q-icon name="mdi-plus" size="18px" />{{ t('game.journalPanel.btnNew') }}
          </button>
        </div>

        <div v-if="isMJ || newCount > 0" class="jp-filters">
          <div v-if="isMJ" class="jp-pills" role="group" :aria-label="t('game.journalPanel.filterLabel')">
            <button
              v-for="f in FILTERS"
              :key="f.value"
              type="button"
              class="jp-pill"
              :aria-pressed="filter === f.value"
              @click="filter = f.value"
            >{{ t(f.label) }}</button>
          </div>
          <button v-if="!isMJ && newCount > 0" type="button" class="jp-text-btn" @click="markAllRead">
            <q-icon name="mdi-check-all" size="16px" />{{ t('game.journalPanel.markAllRead') }}
          </button>
        </div>

        <div class="jp-list">
          <div v-if="filtered.length === 0 && !journalStore.loading" class="jp-empty">
            <q-icon :name="entries.length === 0 ? 'mdi-book-open-page-variant-outline' : 'mdi-magnify-remove-outline'" size="36px" class="jp-empty-icon" aria-hidden="true" />
            <p class="jp-empty-title">{{ entries.length === 0 ? t('game.journalPanel.emptyText') : t('game.journalPanel.noResult') }}</p>
            <p v-if="entries.length === 0" class="jp-empty-text">{{ isMJ ? t('game.journalPanel.emptySubMJ') : t('game.journalPanel.emptySubPlayer') }}</p>
          </div>

          <section v-for="group in groups" :key="group.key" class="jp-group">
            <h3 class="jp-month">{{ group.label }}</h3>
            <ul class="jp-entries">
              <li v-for="entry in group.entries" :key="entry.id" class="jp-entry" :class="{ 'jp-entry--private': !entry.isPublic }">
                <button type="button" class="jp-entry-main" :data-entry="entry.id" @click="openEntry(entry)">
                  <span class="jp-entry-top">
                    <span class="jp-entry-title">{{ entry.title }}</span>
                    <span v-if="!isMJ && isNew(entry)" class="jp-badge jp-badge--new">{{ t('game.journalPanel.badgeNew') }}</span>
                    <span v-if="isMJ && !entry.isPublic" class="jp-badge"><q-icon name="mdi-lock-outline" size="12px" />{{ t('game.journalPanel.badgePrivate') }}</span>
                  </span>
                  <span class="jp-entry-meta">{{ metaOf(entry) }}</span>
                  <span v-if="excerptOf(entry)" class="jp-entry-excerpt">{{ excerptOf(entry) }}</span>
                </button>
                <div v-if="isMJ" class="jp-acts">
                  <button
                    type="button"
                    class="jp-act"
                    :class="{ 'jp-act--on': entry.isPublic }"
                    :aria-label="entry.isPublic ? t('game.journalPanel.makePrivateName', { title: entry.title }) : t('game.journalPanel.publishName', { title: entry.title })"
                    @click="onTogglePublic(entry)"
                  >
                    <q-icon :name="entry.isPublic ? 'mdi-eye-outline' : 'mdi-eye-off-outline'" size="16px" />
                    <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ entry.isPublic ? t('game.journalPanel.tooltipMakePrivate') : t('game.journalPanel.tooltipPublish') }}</q-tooltip>
                  </button>
                  <button type="button" class="jp-act" :aria-label="t('game.journalPanel.editName', { title: entry.title })" @click="openEdit(entry)">
                    <q-icon name="mdi-pencil-outline" size="16px" />
                    <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ t('common.tooltipEdit') }}</q-tooltip>
                  </button>
                  <button type="button" class="jp-act jp-act--danger" :aria-label="t('game.journalPanel.deleteName', { title: entry.title })" @click="onDelete(entry)">
                    <q-icon name="mdi-delete-outline" size="16px" />
                    <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ t('common.tooltipDelete') }}</q-tooltip>
                  </button>
                </div>
              </li>
            </ul>
          </section>
        </div>
      </div>

      <!-- ── Reading page ────────────────────────────────── -->
      <article v-else :key="'page-' + reading.id" ref="pageRef" class="jp-view jp-page" tabindex="-1">
        <nav class="jp-page-nav">
          <button type="button" class="jp-back" @click="closeEntry">
            <q-icon name="mdi-arrow-left" size="18px" />{{ t('game.journalPanel.back') }}
          </button>
          <span class="jp-page-pos">{{ position }}</span>
          <button type="button" class="jp-nav-btn" :disabled="!prevEntry" :aria-label="t('game.journalPanel.prev')" @click="prevEntry && openEntry(prevEntry)">
            <q-icon name="mdi-chevron-left" size="20px" />
            <q-tooltip v-if="prevEntry" class="sg-pop" anchor="bottom middle" self="top middle" :offset="[0, 6]">{{ prevEntry.title }}</q-tooltip>
          </button>
          <button type="button" class="jp-nav-btn" :disabled="!nextEntry" :aria-label="t('game.journalPanel.next')" @click="nextEntry && openEntry(nextEntry)">
            <q-icon name="mdi-chevron-right" size="20px" />
            <q-tooltip v-if="nextEntry" class="sg-pop" anchor="bottom middle" self="top middle" :offset="[0, 6]">{{ nextEntry.title }}</q-tooltip>
          </button>
        </nav>

        <div class="jp-page-scroll">
          <header class="jp-page-head">
            <p class="jp-page-kicker">{{ pageDate }}</p>
            <h2 class="jp-page-title">{{ reading.title }}</h2>
            <p class="jp-page-meta">
              <span>{{ reading.author?.pseudo ?? t('world.memberList.roleMj') }}</span>
              <span v-if="isMJ" class="jp-badge" :class="{ 'jp-badge--public': reading.isPublic }">
                <q-icon :name="reading.isPublic ? 'mdi-eye-outline' : 'mdi-lock-outline'" size="12px" />
                {{ reading.isPublic ? t('game.journalPanel.badgePublic') : t('game.journalPanel.badgePrivate') }}
              </span>
            </p>
            <div v-if="isMJ" class="jp-page-acts">
              <button type="button" class="jp-text-btn" @click="onTogglePublic(reading)">
                <q-icon :name="reading.isPublic ? 'mdi-eye-off-outline' : 'mdi-eye-outline'" size="16px" />
                {{ reading.isPublic ? t('game.journalPanel.tooltipMakePrivate') : t('game.journalPanel.tooltipPublish') }}
              </button>
              <button type="button" class="jp-text-btn" @click="openEdit(reading)">
                <q-icon name="mdi-pencil-outline" size="16px" />{{ t('common.tooltipEdit') }}
              </button>
              <button type="button" class="jp-text-btn jp-text-btn--danger" @click="onDelete(reading)">
                <q-icon name="mdi-delete-outline" size="16px" />{{ t('common.tooltipDelete') }}
              </button>
            </div>
          </header>
          <!-- Sanitized by renderJournalContent (DOMPurify) -->
          <div v-if="reading.content" class="jp-text" v-html="renderJournalContent(reading.content)" />
          <p v-else class="jp-page-empty">{{ t('game.journalPanel.emptyContent') }}</p>
        </div>
      </article>
    </Transition>

    <JournalEntryDialog v-model="dialogOpen" :entry="editing" />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQuasar } from 'quasar';
import { JournalStore } from 'src/stores/journal';
import type { JournalEntryDto } from 'src/interfaces/api/world/journalEntryDto';
import notify from 'src/plugin/notify';
import { apiErrorMessage } from 'src/plugin/apiError';
import { useJournalSeen } from 'src/composables/useJournalSeen';
import ConfirmDeleteDialog from 'src/components/form/ConfirmDeleteDialog.vue';
import JournalEntryDialog from './journal/JournalEntryDialog.vue';
import { groupByMonth, formatSessionDate, renderJournalContent, journalText } from './journal/journalFormat';

/**
 * Campaign journal: list grouped by month (search; GM: public / private filter), an entry opens
 * as a page in the panel. The GM writes, publishes and deletes; players read the public entries,
 * the ones they have not read yet are marked "New" (remembered on this device).
 * Entries are loaded with the game (`game.init`) and kept live by `useRealtimeJournal`.
 */
const { isMJ } = defineProps<{ isMJ: boolean }>();

const { t, locale } = useI18n();
const $q = useQuasar();
const journalStore = JournalStore();
const { isNew, markRead, markAllRead, newCount } = useJournalSeen();

type Filter = 'all' | 'public' | 'private';
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'game.journalPanel.filterAll' },
  { value: 'public', label: 'game.journalPanel.filterPublic' },
  { value: 'private', label: 'game.journalPanel.filterPrivate' },
];
const filter = ref<Filter>('all');
const search = ref('');

const entries = computed(() => journalStore.getEntries);
const filtered = computed(() => {
  const q = search.value.toLowerCase().trim();
  return entries.value.filter((e) => {
    if (isMJ && filter.value === 'public' && !e.isPublic) return false;
    if (isMJ && filter.value === 'private' && e.isPublic) return false;
    return !q || e.title.toLowerCase().includes(q) || journalText(e.content).toLowerCase().includes(q);
  });
});
const groups = computed(() => groupByMonth(filtered.value, locale.value));
/** Reading order = list order (newest first). */
const ordered = computed(() => groups.value.flatMap((g) => g.entries));

function metaOf(entry: JournalEntryDto): string {
  const who = entry.author?.pseudo ?? t('world.memberList.roleMj');
  return entry.sessionDate ? `${formatSessionDate(entry.sessionDate, locale.value)} · ${who}` : who;
}
function excerptOf(entry: JournalEntryDto): string {
  const text = journalText(entry.content);
  return text.length > 140 ? `${text.slice(0, 140)}…` : text;
}

// ── Reading page ──
const readingId = ref<string | null>(null);
const reading = computed(() => entries.value.find((e) => e.id === readingId.value) ?? null);
const pageRef = ref<HTMLElement | null>(null);
const index = computed(() => ordered.value.findIndex((e) => e.id === readingId.value));
// Previous = newer (left arrow), next = older: like turning the pages back in time.
const prevEntry = computed(() => (index.value > 0 ? ordered.value[index.value - 1] ?? null : null));
const nextEntry = computed(() => (index.value >= 0 ? ordered.value[index.value + 1] ?? null : null));
const position = computed(() => (index.value >= 0 ? `${index.value + 1} / ${ordered.value.length}` : ''));
const pageDate = computed(() => {
  const e = reading.value;
  if (!e) return '';
  return formatSessionDate(e.sessionDate ?? e.createdAt, locale.value);
});

const rootRef = ref<HTMLElement | null>(null);
let lastReadId: string | null = null;

function openEntry(entry: JournalEntryDto) {
  readingId.value = entry.id;
  lastReadId = entry.id;
  if (!isMJ) markRead(entry);
}
function closeEntry() { readingId.value = null; }

/** Once the swap is done: focus the page, or back in the list the entry just read. */
function onAfterEnter() {
  if (readingId.value) { pageRef.value?.focus(); return; }
  if (lastReadId) rootRef.value?.querySelector<HTMLElement>(`[data-entry="${lastReadId}"]`)?.focus();
}

// Escape on the page goes back to the list (before the sidebar closes the panel),
// only while the focus is in the panel and no menu / window has the key.
function onKeydown(e: KeyboardEvent) {
  if (e.key !== 'Escape' || !readingId.value) return;
  if (!rootRef.value?.contains(document.activeElement) || document.querySelector('.q-menu, .q-dialog--modal')) return;
  e.preventDefault();
  e.stopPropagation();
  closeEntry();
}
onMounted(() => window.addEventListener('keydown', onKeydown, true));
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown, true));
// Deleted (or made private for a player) while open: back to the list.
watch(reading, (e) => { if (readingId.value && !e) readingId.value = null; });
// Edited while open by the GM: a player reads the new version.
watch(() => reading.value?.updatedAt, () => { if (reading.value && !isMJ) markRead(reading.value); });

// ── GM actions ──
async function onTogglePublic(entry: JournalEntryDto) {
  try {
    await journalStore.updateEntry({
      id: entry.id,
      title: entry.title,
      content: entry.content,
      sessionDate: entry.sessionDate ?? null,
      isPublic: !entry.isPublic,
    });
  } catch (e: unknown) {
    notify.errorNotify(apiErrorMessage(e));
  }
}

const dialogOpen = ref(false);
const editing = ref<JournalEntryDto | null>(null);
function openCreate() {
  editing.value = null;
  dialogOpen.value = true;
}
function openEdit(entry: JournalEntryDto) {
  editing.value = entry;
  dialogOpen.value = true;
}

function onDelete(entry: JournalEntryDto) {
  $q.dialog({
    component: ConfirmDeleteDialog,
    componentProps: {
      title: t('game.journalPanel.deleteTitle'),
      message: t('game.journalPanel.deleteMsg', { title: entry.title }),
      confirmLabel: t('game.journalPanel.deleteBtn'),
    },
  }).onOk(() => { void journalStore.deleteEntry(entry.id); });
}
</script>

<style scoped>
.jp {
  height: 100%;
  overflow: hidden;
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  color: var(--ink);
}
.jp-view { height: 100%; display: flex; flex-direction: column; overflow: hidden; }

/* Toolbar (same look as Actors / Maps / Pins) */
.jp-tools { display: flex; align-items: center; gap: 6px; padding: 10px 12px; border-bottom: 1px solid var(--line-soft); flex-shrink: 0; }
.jp-search {
  flex: 1;
  min-width: 0;
  height: 34px;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 8px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 4px;
  background: rgba(4, 8, 15, 0.6);
  transition: border-color 0.12s;
}
.jp-search:focus-within { border-color: var(--gold); }
.jp-search-icon { color: var(--ink-muted); flex-shrink: 0; }
.jp-search input { flex: 1; min-width: 0; border: 0; outline: none; background: none; color: var(--ink); font: inherit; }
.jp-search input::placeholder { color: var(--ink-muted); }
.jp-search input::-webkit-search-cancel-button { display: none; }
.jp-clear { display: grid; place-items: center; padding: 0; border: 0; background: none; color: var(--ink-muted); cursor: pointer; }
.jp-clear:hover { color: var(--ink); }
.jp-create {
  height: 34px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0 12px 0 8px;
  border: 0;
  border-radius: 4px;
  background: var(--gold);
  color: #111827;
  font-family: var(--font-display);
  font-size: 0.95rem;
  white-space: nowrap;
  box-shadow: 0 3px 0 var(--gold-line);
  cursor: pointer;
  transition: background 0.12s, transform 80ms var(--sg-ease);
}
.jp-create:hover { background: var(--gold-hover); }
.jp-create:active { transform: translateY(2px); box-shadow: 0 1px 0 var(--gold-line); }

.jp-filters { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 8px 12px; border-bottom: 1px solid var(--line-soft); flex-shrink: 0; }
.jp-pills { display: flex; gap: 4px; flex-wrap: wrap; }
.jp-pill {
  height: 26px;
  padding: 0 9px;
  border: 1px solid var(--line-soft);
  border-radius: 4px;
  background: none;
  color: var(--ink-muted);
  font: inherit;
  font-size: 0.6875rem;
  cursor: pointer;
  transition: background 0.12s, color 0.12s, border-color 0.12s;
}
.jp-pill:hover { color: var(--ink); border-color: rgba(253, 200, 0, 0.35); }
.jp-pill[aria-pressed='true'] { background: var(--gold); border-color: var(--gold); color: #111827; }
.jp-text-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 4px;
  border: 0;
  background: none;
  color: var(--ink-muted);
  font: inherit;
  font-size: 0.75rem;
  cursor: pointer;
}
.jp-text-btn:hover { color: var(--gold); }
.jp-text-btn--danger:hover { color: var(--danger); }
.jp-filters .jp-text-btn { margin-left: auto; }

/* List */
.jp-list { flex: 1; min-height: 0; overflow-y: auto; padding: 4px 10px 12px; }
.jp-empty { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 40px 20px; text-align: center; }
.jp-empty-icon { color: var(--gold-line); opacity: 0.7; }
.jp-empty-title { margin: 4px 0 0; font-family: var(--font-display); font-size: 1.15rem; color: var(--ink); }
.jp-empty-text { margin: 0; font-size: 0.75rem; color: var(--ink-muted); }

.jp-month {
  margin: 12px 2px 6px;
  font-family: var(--font-mono);
  font-size: 0.6875rem;
  font-weight: 400;
  line-height: 1.4;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--gold);
}
.jp-entries { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
.jp-entry { position: relative; border: 1px solid var(--line-soft); border-radius: 6px; background: rgba(4, 8, 15, 0.45); }
.jp-entry:hover { border-color: rgba(253, 200, 0, 0.3); }
.jp-entry--private { border-style: dashed; }
.jp-entry-main {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 10px 12px;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.jp-entry-main:focus-visible { outline: 2px solid var(--gold); outline-offset: -2px; border-radius: 6px; }
.jp-entry-top { display: flex; align-items: center; gap: 6px; min-width: 0; }
.jp-entry-title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: var(--font-display); font-size: 1rem; color: var(--ink); }
.jp-entry--private .jp-entry-title { color: var(--ink-muted); }
.jp-entry-meta { font-size: 0.6875rem; color: var(--ink-muted); }
.jp-entry-excerpt {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  font-size: 0.75rem;
  line-height: 1.5;
  color: #C3CAD9;
}
.jp-badge {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 0 6px;
  border: 1px solid var(--line-soft);
  border-radius: 10px;
  color: var(--ink-muted);
  font-family: var(--font-mono);
  font-size: 0.6875rem;
  line-height: 18px;
}
.jp-badge--new { border-color: var(--gold); background: var(--gold); color: #111827; }
.jp-badge--public { color: var(--gold); border-color: var(--line); }

/* Row actions: on hover / keyboard focus */
.jp-acts {
  position: absolute;
  right: 6px;
  top: 6px;
  display: flex;
  gap: 2px;
  padding: 2px;
  border-radius: 4px;
  background: var(--night-1);
  box-shadow: -12px 0 12px var(--night-1);
  opacity: 0;
  pointer-events: none;
  transition: opacity var(--sg-quick) var(--sg-ease);
}
.jp-entry:hover .jp-acts, .jp-entry:focus-within .jp-acts { opacity: 1; pointer-events: auto; }
.jp-act {
  width: 28px;
  height: 28px;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: none;
  color: var(--ink-muted);
  cursor: pointer;
}
.jp-act:hover { color: var(--ink); background: var(--night-2); }
.jp-act--on { color: var(--gold); }
.jp-act--danger:hover { color: var(--danger); }
.jp-act:focus-visible { outline: 2px solid var(--gold); outline-offset: -2px; }

/* Reading page */
.jp-page { outline: none; }
.jp-page-nav { display: flex; align-items: center; gap: 4px; padding: 8px 8px 8px 10px; border-bottom: 1px solid var(--line-soft); flex-shrink: 0; }
.jp-back {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 8px 0 4px;
  border: 0;
  border-radius: 4px;
  background: none;
  color: var(--ink);
  font-family: var(--font-display);
  font-size: 0.95rem;
  cursor: pointer;
}
.jp-back:hover { color: var(--gold); }
.jp-page-pos { margin-left: auto; font-size: 0.6875rem; color: var(--ink-muted); }
.jp-nav-btn {
  width: 32px;
  height: 32px;
  display: grid;
  place-items: center;
  padding: 0;
  border: 1px solid var(--line-soft);
  border-radius: 4px;
  background: none;
  color: var(--ink);
  cursor: pointer;
}
.jp-nav-btn:hover:not(:disabled) { color: var(--gold); border-color: var(--line); }
.jp-nav-btn:disabled { opacity: 0.35; cursor: default; }
.jp-back:focus-visible, .jp-nav-btn:focus-visible { outline: 2px solid var(--gold); outline-offset: 1px; }

.jp-page-scroll { flex: 1; min-height: 0; overflow-y: auto; padding: 18px 18px 28px; }
.jp-page-head { padding-bottom: 14px; margin-bottom: 16px; border-bottom: 1px solid var(--line); }
.jp-page-kicker { margin: 0 0 4px; font-size: 0.6875rem; letter-spacing: 0.12em; text-transform: uppercase; color: var(--gold); }
.jp-page-title { margin: 0; font-family: var(--font-display); font-weight: 400; font-size: 1.6rem; line-height: 1.15; letter-spacing: normal; color: var(--ink); overflow-wrap: anywhere; }
.jp-page-meta { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin: 8px 0 0; font-size: 0.75rem; color: var(--ink-muted); }
.jp-page-acts { display: flex; flex-wrap: wrap; gap: 4px 10px; margin-top: 10px; }
.jp-page-empty { margin: 0; color: var(--ink-muted); font-style: italic; }

/* Entry text (v-html: :deep) */
.jp-text {
  font-size: 0.875rem;
  line-height: 1.75;
  color: var(--ink);
}
.jp-text :deep(p) { margin: 0 0 12px; color: inherit; line-height: inherit; }
.jp-text :deep(p:last-child) { margin-bottom: 0; }
.jp-text :deep(h1), .jp-text :deep(h2), .jp-text :deep(h3) { font-family: var(--font-display); font-weight: 400; color: var(--gold); margin: 20px 0 8px; line-height: 1.2; letter-spacing: normal; }
.jp-text :deep(h1) { font-size: 1.4em; }
.jp-text :deep(h2) { font-size: 1.2em; }
.jp-text :deep(h3) { font-size: 1.05em; }
.jp-text :deep(ul), .jp-text :deep(ol) { padding-left: 20px; margin: 0 0 12px; }
.jp-text :deep(li) { margin-bottom: 4px; }
.jp-text :deep(blockquote) { margin: 12px 0; padding-left: 14px; border-left: 3px solid var(--gold-line); color: var(--ink-muted); font-style: italic; }
.jp-text :deep(hr) { border: 0; border-top: 1px solid var(--line); margin: 18px 0; }
.jp-text :deep(strong) { font-weight: 600; }
.jp-text :deep(code) { padding: 0 4px; border-radius: 3px; background: var(--night-2); }
.jp-text :deep(a) { color: var(--gold); }
</style>
