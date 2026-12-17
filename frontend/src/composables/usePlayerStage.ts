import { watch } from 'vue';
import { api } from 'src/boot/axios';
import { MapStore } from 'src/stores/map';

/**
 * The level a player belongs on: the players' level, unless their token went elsewhere after the GM
 * chose it (server rule, `token/campaign/{id}/my-stage`). The device's last level is the fallback
 * when the server cannot answer. Shared by the game page and the companion.
 */
export async function fetchPlayerStageId(id: string): Promise<string | null> {
  try {
    const { data } = await api.get(`token/campaign/${id}/my-stage`);
    return data?.stageId ?? null;
  } catch {
    return localStorage.getItem(`noctaris:player-stage:${id}`);
  }
}

export function usePlayerStage() {
  const map = MapStore();

  /** Player only: open their own level. Only the view moves, never the players' level. */
  async function restorePlayerStage(id: string) {
    const targetStageId = await fetchPlayerStageId(id);
    if (!targetStageId || targetStageId === map.currentStage?.id) return;
    for (const m of map.maps) {
      const stage = m.stages?.find((s) => s.id === targetStageId);
      if (stage) {
        map.$patch({ currentMapId: m.id, currentStageLevel: stage.level ?? 0 });
        break;
      }
    }
  }

  /** Remembers the player's level for the fallback above. ⚠️ Call AFTER restorePlayerStage. */
  function rememberPlayerStage(id: string) {
    watch(
      () => map.currentStage?.id,
      (stageId) => {
        if (stageId) localStorage.setItem(`noctaris:player-stage:${id}`, stageId);
      },
    );
  }

  return { restorePlayerStage, rememberPlayerStage };
}
