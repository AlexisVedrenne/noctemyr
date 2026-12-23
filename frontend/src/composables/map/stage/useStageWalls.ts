import { onBeforeUnmount, watch } from 'vue';
import { WallStore } from 'src/stores/wall';
import type { StageProps } from './stageProps';
import type { StageLayers } from './stageLayers';

interface WallActions {
  syncLights: () => void;
  scheduleLightRebuild: () => void;
  rebuildFog: () => void;
}

/** Walls and doors, with what they change in the lights and the fog; the wall being drawn. */
export function useStageWalls(props: StageProps, layers: StageLayers, actions: WallActions): void {
  const wallStore = WallStore();

  // Tracks last doorStateVersion seen in walls watcher to distinguish door-toggle vs geometry change.
  let lastSeenDoorVersion = wallStore.doorStateVersion;

  let doorVisionRafId: number | null = null;

  // Walls — geometry or door-state changed: rebuild accordingly.
  // Door toggles (isDoorOpen/isDoorLocked only) skip the expensive exploration-mask rebuild.
  watch(
    () => [props.walls, props.isMJ, props.isPreparation, props.gridSize] as const,
    () => {
      const currentDoorVersion = wallStore.doorStateVersion;
      const isDoorOnlyChange = currentDoorVersion !== lastSeenDoorVersion;
      lastSeenDoorVersion = currentDoorVersion;

      layers.walls.value?.setWalls(props.walls ?? [], props.isMJ ?? false, props.isPreparation ?? false, props.gridSize ?? 64, props.selectedWallId ?? null);
      if (isDoorOnlyChange) {
        // Door toggle: debounce light rebuild + defer fog vision to RAF.
        // DayNight runs via its own watcher (fires same tick on wall change) — per-light wall hash
        // means only lights near the toggled door recompute, so it's fast and needs no skip/defer.
        actions.scheduleLightRebuild();
        if (props.fogConfig?.fogEnabled) {
          if (doorVisionRafId !== null) cancelAnimationFrame(doorVisionRafId);
          doorVisionRafId = requestAnimationFrame(() => {
            doorVisionRafId = null;
            layers.fog.value?.updateCurrentVision(props.visionShapes ?? [], []);
          });
        }
      } else {
        actions.syncLights();
        actions.rebuildFog();
      }
    },
    { deep: true },
  );

  // Walls — selection only: redraw highlights, no fog/light recalc
  watch(
    () => props.selectedWallId,
    () => {
      layers.walls.value?.setWalls(props.walls ?? [], props.isMJ ?? false, props.isPreparation ?? false, props.gridSize ?? 64, props.selectedWallId ?? null);
    },
  );

  watch(
    () => [props.wallMode, props.wallAnchor, props.wallPreviewPos, props.wallSnapTarget] as const,
    () => {
      const wl = layers.walls.value;
      if (!wl) return;
      const anchor = props.wallAnchor;
      const preview = props.wallPreviewPos;
      const mode = props.wallMode;
      if (anchor && preview && mode && mode !== 'select') {
        wl.setPreview(anchor.x, anchor.y, preview.x, preview.y, mode);
      } else {
        wl.clearPreview();
      }
      wl.setAnchor(anchor && mode && mode !== 'select' ? anchor : null);
      wl.setSnapTarget(mode && mode !== 'select' ? (props.wallSnapTarget ?? null) : null);
    },
  );

  onBeforeUnmount(() => {
    if (doorVisionRafId !== null) cancelAnimationFrame(doorVisionRafId);
  });
}
