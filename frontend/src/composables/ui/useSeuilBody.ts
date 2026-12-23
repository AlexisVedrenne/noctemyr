import { onBeforeUnmount } from 'vue';

/**
 * Puts `body.seuil` (the "Le Seuil" styles, seuil.css) for as long as the calling
 * layout is mounted. Counted: going from one "Le Seuil" layout to another (sign-in
 * page → main layout) never drops the class in between.
 */
let users = 0;

export function useSeuilBody(): void {
  users++;
  document.body.classList.add('seuil');
  onBeforeUnmount(() => {
    users = Math.max(0, users - 1);
    if (users === 0) document.body.classList.remove('seuil');
  });
}
