import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { JournalStore } from 'src/stores/journal';
import { groupByMonth, journalText } from './journalFormat';

export type JournalFilter = 'all' | 'public' | 'private';
export const JOURNAL_FILTERS: { value: JournalFilter; label: string }[] = [
  { value: 'all', label: 'game.journalPanel.filterAll' },
  { value: 'public', label: 'game.journalPanel.filterPublic' },
  { value: 'private', label: 'game.journalPanel.filterPrivate' },
];

/** Entries of the journal with the search and the GM's filter, grouped by month. */
export function useJournalList(isMJ: () => boolean) {
  const { locale } = useI18n();
  const journalStore = JournalStore();
  const filter = ref<JournalFilter>('all');
  const search = ref('');

  const entries = computed(() => journalStore.getEntries);
  const filtered = computed(() => {
    const q = search.value.toLowerCase().trim();
    return entries.value.filter((e) => {
      if (isMJ() && filter.value === 'public' && !e.isPublic) return false;
      if (isMJ() && filter.value === 'private' && e.isPublic) return false;
      return !q || e.title.toLowerCase().includes(q) || journalText(e.content).toLowerCase().includes(q);
    });
  });
  const groups = computed(() => groupByMonth(filtered.value, locale.value));
  /** Reading order = list order (newest first). */
  const ordered = computed(() => groups.value.flatMap((g) => g.entries));

  return { filter, search, entries, filtered, groups, ordered };
}
