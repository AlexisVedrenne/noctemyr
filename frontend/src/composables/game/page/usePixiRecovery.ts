import { onBeforeUnmount, ref } from 'vue';

/** Lost WebGL context: the map is hidden at once (nothing may show without its fog), then a new stage
 * is built — as soon as the tab is visible again (a hidden tab may not get a context). */
export function usePixiRecovery() {
  const pixiGeneration = ref(0);
  const glContextLost = ref(false);
  function rebuildPixiStage() {
    document.removeEventListener('visibilitychange', rebuildWhenVisible);
    glContextLost.value = false;
    pixiGeneration.value++;
  }
  function rebuildWhenVisible() {
    if (document.visibilityState === 'visible') rebuildPixiStage();
  }
  function onGlContextLost() {
    glContextLost.value = true;
    if (document.visibilityState === 'visible') rebuildPixiStage();
    else document.addEventListener('visibilitychange', rebuildWhenVisible);
  }
  onBeforeUnmount(() => document.removeEventListener('visibilitychange', rebuildWhenVisible));

  return { pixiGeneration, glContextLost, onGlContextLost };
}
