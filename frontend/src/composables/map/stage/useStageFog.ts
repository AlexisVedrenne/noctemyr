import { onBeforeUnmount, ref, watch } from 'vue';
import { useFogExploration } from 'src/composables/map/useFogExploration';
import { TokenStore } from 'src/stores/token';
import type { StageProps } from './stageProps';
import type { StageLayers } from './stageLayers';

/** Fog of war: what is seen now, what was explored, its autosave. */
export function useStageFog(props: StageProps, layers: StageLayers) {
  const tokenStore = TokenStore();

  const {
    explorationHistory,
    explorationByCharacter,
    accumulateExploration,
    saveAllCharacterExplorations,
    loadExplorationForAllTokens,
    rebuildExplorationFromMemory,
    clearCharacterExploration: clearExploration,
    resetExploration,
  } = useFogExploration();

  // Throttle for exploration history accumulation
  let updateHistoryTimeout: ReturnType<typeof setTimeout> | null = null;
  // Debounce for auto-save
  let autoSaveTimeout: ReturnType<typeof setTimeout> | null = null;
  const initialLoadDone = ref(false);

  function updateFog(): void {
    const fl = layers.fog.value;
    const config = props.fogConfig;
    if (!fl || !config) return;

    // Sync map dimensions — may be 0 at FogLayer construction time if map not yet loaded
    fl.setSize(props.mapWidth ?? 0, props.mapHeight ?? 0);

    if (!config.fogEnabled) {
      fl.setVisible(false);
      return;
    }

    // MJ without selected token → full visibility, hide fog
    if (props.isMJ && !tokenStore.selected.tokenId) {
      fl.setVisible(false);
      return;
    }

    fl.setVisible(true);

    if (config.fogExplorationEnabled) {
      accumulateExploration(props.visionShapes ?? [], props.lightShapes ?? []);
    }

    fl.buildBaseFog(config, explorationHistory.value, props.walls ?? []);
    fl.updateCurrentVision(props.visionShapes ?? [], []);
  }

  function throttledUpdateHistory(): void {
    if (updateHistoryTimeout) return;
    updateHistoryTimeout = setTimeout(() => {
      const config = props.fogConfig;
      if (config?.fogExplorationEnabled) {
        accumulateExploration(props.visionShapes ?? [], props.lightShapes ?? []);
        if (autoSaveTimeout) clearTimeout(autoSaveTimeout);
        autoSaveTimeout = setTimeout(() => {
          // The store says what went wrong; the session may also have just ended (demo time up).
          void saveAllCharacterExplorations(props.mapStageId ?? '', canSaveExploration).catch(() => { /* already said */ });
          autoSaveTimeout = null;
        }, 2000);
      }
      if (props.fogConfig) {
        layers.fog.value?.buildBaseFog(props.fogConfig, explorationHistory.value, props.walls ?? []);
        layers.fog.value?.updateCurrentVision(props.visionShapes ?? [], []);
      }
      updateHistoryTimeout = null;
    }, 100);
  }

  function resetFog(): void {
    resetExploration();
    layers.fog.value?.resetCaches();
    updateFog();
  }

  function revealAll(): void {
    layers.fog.value?.setVisible(false);
  }

  function clearCharacterExploration(characterId: string): void {
    clearExploration(characterId);
    layers.fog.value?.resetCaches();
    updateFog();
  }

  // GM saves every character; a player only the characters they own.
  function canSaveExploration(characterId: string): boolean {
    if (props.isMJ) return true;
    return (props.tokens ?? []).some(
      (t) => t.character?.id === characterId && t.character?.owner?.id === props.currentUserId,
    );
  }

  async function saveExplorationManual(): Promise<void> {
    await saveAllCharacterExplorations(props.mapStageId ?? '', canSaveExploration);
  }

  async function loadFogForTokens(): Promise<void> {
    if (!props.mapStageId) return;
    await loadExplorationForAllTokens(
      props.tokens ?? [],
      props.mapStageId,
      props.isMJ ?? false,
      props.currentUserId ?? null,
    );
    updateFog();
    warmExplorationPolygons();
  }

  /** Every loaded character's circles, wall-clipped in the background (see FogLayer.warmPolygons). */
  function warmExplorationPolygons(): void {
    if (!props.fogConfig?.fogExplorationEnabled) return;
    layers.fog.value?.warmPolygons([...explorationByCharacter.value.values()].flat(), props.walls ?? []);
  }

  // Fog — isMJ change
  watch(
    () => props.isMJ,
    () => updateFog(),
  );

  // Fog — config change
  const fogConfigKey = ref('');
  watch(
    () => {
      const c = props.fogConfig;
      if (!c) return '';
      return `${c.fogEnabled}|${c.fogExplorationEnabled}|${c.fogUnexploredOpacity}|${c.fogExploredOpacity}|${c.fogColorHex}`;
    },
    (newKey) => {
      if (newKey !== fogConfigKey.value) {
        fogConfigKey.value = newKey;
        updateFog();
      }
    },
  );

  // Fog — real-time vision clearing (not throttled).
  // Watch key is visionShapes only: lightShapes is NOT used by FogLayer._render() and
  // computing it on every token drag (O(lights × walls) raycasting) causes a synchronous freeze.
  // lightShapes exploration is handled separately via throttledUpdateHistory (debounced 100ms).
  watch(
    () =>
      (props.visionShapes ?? [])
        .map((s) => `${s.cx.toFixed(0)}:${s.cy.toFixed(0)}:${s.radius}`)
        .join('|'),
    () => {
      const fl = layers.fog.value;
      const config = props.fogConfig;
      if (!fl || !config?.fogEnabled) return;
      if (props.isMJ && !tokenStore.selected.tokenId) return;
      fl.updateCurrentVision(props.visionShapes ?? [], []);
    },
  );

  // Fog — exploration history accumulation (throttled)
  const tokenHistoryKey = ref('');
  watch(
    () =>
      (props.visionShapes ?? [])
        .map((s) => `${s.token.id}:${Math.round(s.cx / 10)}:${Math.round(s.cy / 10)}`)
        .join('|'),
    (newKey) => {
      if (newKey !== tokenHistoryKey.value) {
        tokenHistoryKey.value = newKey;
        throttledUpdateHistory();
      }
    },
  );

  // Fog — initial load when tokens arrive
  watch(
    () => (props.tokens ?? []).length,
    async (newLen) => {
      if (newLen > 0 && !initialLoadDone.value && props.fogConfig?.fogEnabled) {
        initialLoadDone.value = true;
        await loadFogForTokens();
      }
    },
  );

  // Fog — rebuild from in-memory exploration when selected token changes.
  // Never hits the API here: loadFogForSelectedToken() was returning stale DB data
  // (save has a 2s debounce) and replacing live accumulated circles → visible fog reset.
  watch(
    () => tokenStore.selected.tokenId,
    () => {
      rebuildExplorationFromMemory(
        tokenStore.selected.tokenId ?? null,
        props.tokens ?? [],
        props.isMJ ?? false,
        props.currentUserId ?? null,
      );
      updateFog();
    },
  );

  /** Another level: its own exploration. Returns the loading to wait for, null when there is none. */
  function onStageChanged(): Promise<void> | null {
    layers.fog.value?.resetCaches();
    resetExploration();

    if (!props.fogConfig?.fogEnabled) {
      initialLoadDone.value = false;
      return null;
    }

    // If tokens are already present, reload immediately (count may not change between stages)
    if ((props.tokens ?? []).length > 0) {
      initialLoadDone.value = true;
      return loadFogForTokens();
    }
    initialLoadDone.value = false;
    return null;
  }

  /** First drawing, once the layers exist. */
  async function loadFirstFog(): Promise<void> {
    if (!props.fogConfig?.fogEnabled) return;
    if ((props.tokens ?? []).length > 0) {
      initialLoadDone.value = true;
      await loadFogForTokens();
    } else {
      updateFog();
    }
  }

  /** The walls moved: the explored areas are cut again. */
  function rebuildForWalls(): void {
    if (!props.fogConfig) return;
    layers.fog.value?.invalidateExplorationMask();
    layers.fog.value?.buildBaseFog(props.fogConfig, explorationHistory.value, props.walls ?? []);
    layers.fog.value?.updateCurrentVision(props.visionShapes ?? [], []);
    warmExplorationPolygons();
  }

  onBeforeUnmount(() => {
    // The exploration not saved yet (autosave pending): kept for the next stage or the next visit.
    void saveExplorationManual().catch(() => { /* best effort */ });
    if (updateHistoryTimeout) clearTimeout(updateHistoryTimeout);
    if (autoSaveTimeout) clearTimeout(autoSaveTimeout);
  });

  return {
    updateFog, resetFog, revealAll, clearCharacterExploration, saveExplorationManual,
    onStageChanged, loadFirstFog, rebuildForWalls,
  };
}
