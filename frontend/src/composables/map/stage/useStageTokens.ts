import { onBeforeUnmount, watch, watchEffect, type Ref } from 'vue';
import type { StageProps } from './stageProps';
import type { StageLayers } from './stageLayers';

/** Tokens, pins and lights of the map. */
export function useStageTokens(props: StageProps, layers: StageLayers, reducedMotion: Ref<boolean>) {
  let lightRebuildTimer: ReturnType<typeof setTimeout> | null = null;
  let visionLightTimer: ReturnType<typeof setTimeout> | null = null;

  function syncTokens(): void {
    const tl = layers.tokens.value;
    if (!tl) return;
    tl.reducedMotion = reducedMotion.value;
    tl.setTokens(
      props.tokens ?? [],
      props.visibleTokenIds ?? new Set(),
      props.selectedTokenId ?? null,
      props.isMJ ?? false,
      props.currentUserId ?? null,
      props.gridSize ?? 64,
      props.speakingTokenIds,
    );
  }

  function syncLights(): void {
    const ll = layers.lights.value;
    if (!ll) return;
    ll.setLights(props.tokens ?? [], props.visibleTokenIds ?? new Set(), props.gridSize ?? 64, props.walls ?? []);
    ll.setVisionTints(props.viewerTokens ?? [], props.gridSize ?? 64, props.fogEnabled ?? false);

    ll.setStaticLights(props.staticLights ?? [], props.walls ?? []);
  }

  function scheduleLightRebuild(): void {
    if (lightRebuildTimer) clearTimeout(lightRebuildTimer);
    lightRebuildTimer = setTimeout(() => {
      syncLights();
      lightRebuildTimer = null;
    }, 30);
  }

  function scheduleVisionLightSync(): void {
    if (visionLightTimer) clearTimeout(visionLightTimer);
    visionLightTimer = setTimeout(() => {
      syncLights();
      visionLightTimer = null;
    }, 80);
  }

  // Tokens
  watch(
    () => [props.tokens, props.visibleTokenIds, props.selectedTokenId, props.isMJ, props.speakingTokenIds, reducedMotion.value] as const,
    () => syncTokens(),
    { deep: true },
  );

  // Lights — structural changes: immediate rebuild
  watch(
    () => [props.tokens, props.visibleTokenIds, props.fogEnabled, props.staticLights, props.isMJ, props.gridSize] as const,
    () => syncLights(),
    { deep: true },
  );

  // Lights — viewer position/vision polygon: debounced to avoid RenderTexture rebuild on every movement frame
  // visionShapes changes every pixel of movement; 80ms debounce caps rebuilds to ~12/sec instead of ~30/sec
  watch(
    () => [props.viewerTokens, props.visionShapes] as const,
    () => scheduleVisionLightSync(),
    { deep: true },
  );

  onBeforeUnmount(() => {
    if (lightRebuildTimer) clearTimeout(lightRebuildTimer);
    if (visionLightTimer) clearTimeout(visionLightTimer);
  });

  return { syncTokens, syncLights, scheduleLightRebuild };
}

/** Pins of the map. */
export function useStagePins(props: StageProps, layers: StageLayers): void {
  watchEffect(() => {
    const pl = layers.pins.value;
    if (!pl) return;
    pl.setPins(
      props.pins ?? [],
      props.isMJ ?? false,
      props.pinDragOverride ?? null,
      props.hoveredPinId ?? null,
    );
  });

}
