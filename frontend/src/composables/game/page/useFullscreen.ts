import { ref } from 'vue';

/** Full screen of the page; the page listens to `fullscreenchange`. */
export function useFullscreen() {
  const isFullscreen = ref(!!document.fullscreenElement);
  function onFullscreenChange() { isFullscreen.value = !!document.fullscreenElement; }
  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen();
    } else {
      void document.exitFullscreen();
    }
  }

  return { isFullscreen, onFullscreenChange, toggleFullscreen };
}
