import { computed } from 'vue';
import { useQuasar } from 'quasar';

export function useScreen() {
  const $q = useQuasar();

  const isMobile = computed(() => $q.screen.lt.md);
  const isTablet = computed(() => $q.screen.md);
  const isDesktop = computed(() => $q.screen.gt.md);

  return { isMobile, isTablet, isDesktop };
}
