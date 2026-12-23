import { computed, ref, watch } from 'vue';
import { JournalStore } from 'src/stores/journal';
import { CampaignStore } from 'src/stores/campaign';
import type { JournalEntryDto } from 'src/interfaces/api/world/journalEntryDto';

interface SeenState {
  /** Newest `updatedAt` known on the first visit: entries up to it count as read. */
  since: string;
  /** Entries read since, with the `updatedAt` read (an edited entry is new again). */
  read: Record<string, string>;
}

const keyOf = (campaignId: string) => `noctaris_journal_seen_${campaignId}`;

function load(campaignId: string): SeenState | null {
  try {
    const v = JSON.parse(localStorage.getItem(keyOf(campaignId)) ?? 'null') as SeenState | null;
    return v && typeof v.since === 'string' && v.read && typeof v.read === 'object' ? v : null;
  } catch {
    return null;
  }
}

// One state for the whole page (rail dot and panel read the same thing).
const state = ref<SeenState | null>(null);
let stateCampaign: string | null = null;

/**
 * Journal entries a player has not read yet, remembered on this device (no server).
 * The first time a campaign is opened, everything already there counts as read.
 * Only meaningful for players: the GM writes the entries.
 */
export function useJournalSeen() {
  const journalStore = JournalStore();
  const campaignStore = CampaignStore();

  function save() {
    if (!stateCampaign || !state.value) return;
    try { localStorage.setItem(keyOf(stateCampaign), JSON.stringify(state.value)); } catch { /* private mode: kept for this visit */ }
  }

  // Start (or switch campaign) once the entries of this campaign are loaded.
  watch(
    () => [campaignStore.currentCampaignId, journalStore.loadedCampaignId] as const,
    ([id, loaded]) => {
      if (!id || loaded !== id || stateCampaign === id) return;
      stateCampaign = id;
      state.value = load(id) ?? {
        since: journalStore.entries.reduce((max, e) => (e.updatedAt > max ? e.updatedAt : max), ''),
        read: {},
      };
      save();
    },
    { immediate: true },
  );

  function isNew(entry: JournalEntryDto): boolean {
    const s = state.value;
    if (!s || stateCampaign !== campaignStore.currentCampaignId || !entry.isPublic) return false;
    return entry.updatedAt > s.since && s.read[entry.id] !== entry.updatedAt;
  }

  function markRead(entry: JournalEntryDto) {
    if (!state.value || !isNew(entry)) return;
    state.value = { ...state.value, read: { ...state.value.read, [entry.id]: entry.updatedAt } };
    save();
  }

  function markAllRead() {
    const s = state.value;
    if (!s) return;
    const since = journalStore.entries.reduce((max, e) => (e.updatedAt > max ? e.updatedAt : max), s.since);
    state.value = { since, read: {} };
    save();
  }

  const newCount = computed(() => journalStore.entries.filter(isNew).length);

  return { isNew, markRead, markAllRead, newCount };
}
