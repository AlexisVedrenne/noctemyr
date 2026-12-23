import { onMounted, onBeforeUnmount } from 'vue';

/**
 * Lets the page use the whole screen of a phone with a notch / rounded corners / home bar
 * (`viewport-fit=cover`) while it is mounted: without it iOS gives `env(safe-area-inset-*)` = 0
 * and the page cannot keep its edges clear of them. Call during setup; the page must pad
 * itself with the insets. The previous viewport is restored when the page leaves.
 */
export function useViewportFitCover(): void {
  let previous: string | null = null;
  onMounted(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    if (!meta || meta.content.includes('viewport-fit')) return;
    previous = meta.content;
    meta.content = `${meta.content}, viewport-fit=cover`;
  });
  onBeforeUnmount(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    if (meta && previous !== null) meta.content = previous;
    previous = null;
  });
}
