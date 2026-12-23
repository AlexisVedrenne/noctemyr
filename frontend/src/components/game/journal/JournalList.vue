<template>
  <div class="jp-view">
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
      <button v-if="isMJ" type="button" class="jp-create" :aria-label="t('game.journalPanel.newEntry')" @click="emit('create')">
        <q-icon name="mdi-plus" size="18px" />{{ t('game.journalPanel.btnNew') }}
      </button>
    </div>

    <div v-if="isMJ || newCount > 0" class="jp-filters">
      <div v-if="isMJ" class="jp-pills" role="group" :aria-label="t('game.journalPanel.filterLabel')">
        <button
          v-for="f in JOURNAL_FILTERS"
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
            <button type="button" class="jp-entry-main" :data-entry="entry.id" @click="emit('open', entry)">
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
                @click="emit('togglePublic', entry)"
              >
                <q-icon :name="entry.isPublic ? 'mdi-eye-outline' : 'mdi-eye-off-outline'" size="16px" />
                <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ entry.isPublic ? t('game.journalPanel.tooltipMakePrivate') : t('game.journalPanel.tooltipPublish') }}</q-tooltip>
              </button>
              <button type="button" class="jp-act" :aria-label="t('game.journalPanel.editName', { title: entry.title })" @click="emit('edit', entry)">
                <q-icon name="mdi-pencil-outline" size="16px" />
                <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ t('common.tooltipEdit') }}</q-tooltip>
              </button>
              <button type="button" class="jp-act jp-act--danger" :aria-label="t('game.journalPanel.deleteName', { title: entry.title })" @click="emit('delete', entry)">
                <q-icon name="mdi-delete-outline" size="16px" />
                <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ t('common.tooltipDelete') }}</q-tooltip>
              </button>
            </div>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { JournalStore } from 'src/stores/journal';
import type { JournalEntryDto } from 'src/interfaces/api/world/journalEntryDto';
import { useJournalSeen } from 'src/composables/game/useJournalSeen';
import { formatSessionDate, journalText, type JournalGroup } from './journalFormat';
import { JOURNAL_FILTERS, type JournalFilter } from './useJournalList';

/** List of the journal: search, filter (GM), entries by month, "New" for a player. */
defineProps<{ isMJ: boolean; entries: JournalEntryDto[]; filtered: JournalEntryDto[]; groups: JournalGroup[] }>();
const search = defineModel<string>('search', { required: true });
const filter = defineModel<JournalFilter>('filter', { required: true });
const emit = defineEmits<{
  create: [];
  open: [entry: JournalEntryDto];
  edit: [entry: JournalEntryDto];
  delete: [entry: JournalEntryDto];
  togglePublic: [entry: JournalEntryDto];
}>();

const { t, locale } = useI18n();
const journalStore = JournalStore();
const { isNew, markAllRead, newCount } = useJournalSeen();

function metaOf(entry: JournalEntryDto): string {
  const who = entry.author?.pseudo ?? t('world.memberList.roleMj');
  return entry.sessionDate ? `${formatSessionDate(entry.sessionDate, locale.value)} · ${who}` : who;
}
function excerptOf(entry: JournalEntryDto): string {
  const text = journalText(entry.content);
  return text.length > 140 ? `${text.slice(0, 140)}…` : text;
}
</script>

<style scoped src="./journal.css"></style>

<style scoped>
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
.jp-badge--new { border-color: var(--gold); background: var(--gold); color: #111827; }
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
</style>
