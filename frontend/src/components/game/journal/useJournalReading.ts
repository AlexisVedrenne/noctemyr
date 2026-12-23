import { computed, onBeforeUnmount, onMounted, ref, watch, type ComputedRef } from 'vue';
import type { JournalEntryDto } from 'src/interfaces/api/world/journalEntryDto';
import { useJournalSeen } from 'src/composables/game/useJournalSeen';

/**
 * The entry open as a page: previous / next in the order of the list, focus after the swap, Escape
 * to go back. A player who opens an entry has read it. `rootRef` goes on the root of the panel.
 */
export function useJournalReading(isMJ: () => boolean, entries: ComputedRef<JournalEntryDto[]>, ordered: ComputedRef<JournalEntryDto[]>) {
  const { markRead } = useJournalSeen();
  const readingId = ref<string | null>(null);
  const reading = computed(() => entries.value.find((e) => e.id === readingId.value) ?? null);
  const index = computed(() => ordered.value.findIndex((e) => e.id === readingId.value));
  // Previous = newer (left arrow), next = older: like turning the pages back in time.
  const prevEntry = computed(() => (index.value > 0 ? ordered.value[index.value - 1] ?? null : null));
  const nextEntry = computed(() => (index.value >= 0 ? ordered.value[index.value + 1] ?? null : null));
  const position = computed(() => (index.value >= 0 ? `${index.value + 1} / ${ordered.value.length}` : ''));

  const rootRef = ref<HTMLElement | null>(null);
  let lastReadId: string | null = null;

  function openEntry(entry: JournalEntryDto) {
    readingId.value = entry.id;
    lastReadId = entry.id;
    if (!isMJ()) markRead(entry);
  }
  function closeEntry() { readingId.value = null; }

  /** Once the swap is done: focus the page, or back in the list the entry just read. */
  function onAfterEnter() {
    if (readingId.value) { rootRef.value?.querySelector<HTMLElement>('.jp-page')?.focus(); return; }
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
  watch(() => reading.value?.updatedAt, () => { if (reading.value && !isMJ()) markRead(reading.value); });

  return { rootRef, reading, prevEntry, nextEntry, position, openEntry, closeEntry, onAfterEnter };
}
