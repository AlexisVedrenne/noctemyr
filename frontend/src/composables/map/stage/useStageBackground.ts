import { watch } from 'vue';
import type { BackgroundLayer } from 'src/pixi/BackgroundLayer';
import type { StageProps } from './stageProps';
import type { StageLayers } from './stageLayers';

/** Map image, its ambiance, and the pan / zoom of the page. `onMapShown` = another map is drawn. */
export function useStageBackground(props: StageProps, layers: StageLayers, onMapResized: () => void, onMapShown: () => void) {
  function syncViewport(): void {
    const vp = layers.viewport.value;
    if (!vp) return;
    vp.position.set(props.panX ?? 0, props.panY ?? 0);
    vp.scale.set(props.scale ?? 1);
  }

  async function loadBackground(bg: BackgroundLayer): Promise<void> {
    const w = props.mapWidth ?? 0;
    const h = props.mapHeight ?? 0;
    const url = props.mapUrl ?? '';

    if (url && w && h) {
      await bg.loadMap(url, w, h);
      bg.setAmbiance(props.ambientBrightness ?? 1, props.ambientSaturation ?? 1, props.ambientColor ?? '#ffffff', w, h);
    }
    syncViewport();
  }

  // Scene change — reload map + redraw. The size counts too: a level may have no image, and the
  // layers are often created before the level is known (size 0: they would never draw anything).
  watch(
    () => [props.mapUrl ?? '', props.mapWidth ?? 0, props.mapHeight ?? 0] as const,
    async ([url, w, h]) => {
      const bg = layers.background.value;
      const vp = layers.viewport.value;
      if (!bg || !vp || !w || !h) return;
      vp.resize(undefined, undefined, w, h);
      if (url) await bg.loadMap(url, w, h);
      else bg.clearMap();
      if ((props.mapUrl ?? '') !== url || props.mapWidth !== w || props.mapHeight !== h || !layers.background.value) return;
      bg.setAmbiance(props.ambientBrightness ?? 1, props.ambientSaturation ?? 1, props.ambientColor ?? '#ffffff', w, h);
      layers.fog.value?.setSize(w, h);
      layers.walls.value?.setSize(w, h);
      layers.dayNight.value?.setSize(w, h);
      layers.clouds.value?.setSize(w, h, props.gridSize ?? 64);
      onMapResized();
      syncViewport();
      onMapShown();
    },
  );

  // Pan/zoom
  watch(
    () => [props.panX, props.panY, props.scale] as [number | undefined, number | undefined, number | undefined],
    () => syncViewport(),
  );

  // Ambiance
  watch(
    () => [props.ambientBrightness, props.ambientSaturation, props.ambientColor] as [number | undefined, number | undefined, string | undefined],
    ([brightness, saturation, color]) => {
      const bg = layers.background.value;
      const w = props.mapWidth ?? 0;
      const h = props.mapHeight ?? 0;
      if (!bg || !w || !h) return;
      bg.setAmbiance(brightness ?? 1, saturation ?? 1, color ?? '#ffffff', w, h);
    },
  );

  return { syncViewport, loadBackground };
}
