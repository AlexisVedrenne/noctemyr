import { computed } from 'vue';
import { WorldStore } from 'src/stores/world';
import { useTables } from 'src/composables/campaigns/useTables';
import type { AmbianceKey } from 'src/ambiances/catalog';

/** Scenery of a world without cover and without any table. */
export const DEFAULT_WORLD_AMBIANCE: AmbianceKey = 'sanctuaire';

/** What a world tile shows (home page, worlds page). */
export interface HomeWorld {
  id: string;
  name: string;
  description: string;
  /** The user owns the world (may edit and delete it). */
  owned: boolean;
  coverId: string | null;
  /** Scenery when the world has no cover: the ambiance of its latest table. */
  ambiance: AmbianceKey;
  campaigns: number;
  lore: number;
  events: number;
  updatedAt: string;
}

/**
 * The user's worlds (owned and shared), most recently updated first. Campaign
 * counts and scenery come from the tables the user can open in each world.
 */
export function useWorlds() {
  const worldStore = WorldStore();
  const { tables } = useTables();

  const worlds = computed<HomeWorld[]>(() => {
    const latestFirst = [...tables.value].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return [
      ...worldStore.ownedWorlds.map((w) => ({ w, owned: true })),
      ...worldStore.sharedWorlds.map((w) => ({ w, owned: false })),
    ]
      .filter((x) => !!x.w.id)
      .map(({ w, owned }) => {
        const own = latestFirst.filter((tb) => tb.worldId === w.id);
        return {
          id: w.id!,
          name: w.name ?? '',
          description: (w.description ?? '').trim(),
          owned,
          coverId: w.cover?.id ?? null,
          ambiance: own[0]?.ambiance ?? DEFAULT_WORLD_AMBIANCE,
          campaigns: own.length,
          lore: w.loreCount ?? 0,
          events: w.eventCount ?? 0,
          updatedAt: w.updatedAt ?? '',
        };
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  });

  return { worlds };
}
