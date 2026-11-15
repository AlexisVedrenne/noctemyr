import { ref } from 'vue';
import type { LightSourceDto } from 'src/interfaces/api/map/lightSourceDto';

/** GM light placement mode and light editor dialog state. */
export function useLightPlacement() {
  const placingLight = ref(false);
  const showLightIcons = ref(true);
  const lightEditorOpen = ref(false);
  const editingLight = ref<LightSourceDto | null>(null);
  const pendingLightPos = ref<{ x: number; y: number } | null>(null);

  function onToggleLightPlacement() { placingLight.value = !placingLight.value; }

  function onLightMarkerDblClick(light: LightSourceDto) {
    editingLight.value = light;
    pendingLightPos.value = null;
    lightEditorOpen.value = true;
  }

  return { placingLight, showLightIcons, lightEditorOpen, editingLight, pendingLightPos, onToggleLightPlacement, onLightMarkerDblClick };
}
