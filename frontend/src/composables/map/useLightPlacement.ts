import { ref, watch } from 'vue';
import type { LightSourceDto } from 'src/interfaces/api/map/lightSourceDto';

/** "Show the light icons" of the GM, remembered on this device (every campaign). */
const SHOW_ICONS_KEY = 'noctaris:show-light-icons';

function readShowIcons(): boolean {
  try { return localStorage.getItem(SHOW_ICONS_KEY) !== '0'; } catch { return true; }
}

/** GM light placement mode and light editor dialog state. */
export function useLightPlacement() {
  const placingLight = ref(false);
  const showLightIcons = ref(readShowIcons());
  watch(showLightIcons, (on) => {
    try { localStorage.setItem(SHOW_ICONS_KEY, on ? '1' : '0'); } catch { /* private mode: kept for this visit */ }
  });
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
