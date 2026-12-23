import { ref, watch } from 'vue';

const keyOf = (campaignId: string, kind: string) => `noctaris_${kind}_folders_${campaignId}`;

function read(campaignId: string | null, kind: string): string[] {
  if (!campaignId) return [];
  try {
    const v = JSON.parse(localStorage.getItem(keyOf(campaignId, kind)) ?? '[]') as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

/**
 * Folders of a panel (Actors, Pins) that are closed, remembered per campaign on this
 * device: the panel is unmounted each time it closes, and a long list must not
 * reopen every folder. A new folder is open (it is not in the set).
 * `kind` keeps each panel's folders apart ('actor' = the Actors panel, its stored key).
 */
export function useCollapsedFolders(campaignId: () => string | null, kind = 'actor') {
  const collapsed = ref<Set<string>>(new Set(read(campaignId(), kind)));

  watch(campaignId, (id) => { collapsed.value = new Set(read(id, kind)); });
  watch(collapsed, (set) => {
    const id = campaignId();
    if (!id) return;
    try { localStorage.setItem(keyOf(id, kind), JSON.stringify([...set])); } catch { /* private mode: kept for this visit */ }
  });

  /** Forgets folders that no longer exist (deleted, other campaign). */
  function prune(existing: string[]) {
    const keep = new Set(existing);
    const next = [...collapsed.value].filter((id) => keep.has(id));
    if (next.length !== collapsed.value.size) collapsed.value = new Set(next);
  }

  return { collapsed, prune };
}
