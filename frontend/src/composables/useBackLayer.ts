import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';

/**
 * A layer of a page (an opened sheet, a bottom sheet) kept in the address as `?<name>=<value>`,
 * so the back gesture (iPhone edge swipe, Android back button) closes it instead of leaving
 * the page. Opening pushes a history step; closing goes back to it when it is the previous
 * one, else removes the parameter in place (page reloaded with the layer open).
 */
export function useBackLayer(name: string) {
  const route = useRoute();
  const router = useRouter();

  const value = computed(() => {
    const v = route.query[name];
    return typeof v === 'string' && v ? v : null;
  });

  function withoutLayer() {
    const query = { ...route.query };
    delete query[name];
    return query;
  }

  function open(v: string) {
    if (value.value === v) return;
    const query = { ...route.query, [name]: v };
    // Another value of an open layer: same step, the back gesture still closes it.
    if (value.value) void router.replace({ query });
    else void router.push({ query });
  }

  function close() {
    if (!value.value) return;
    const query = withoutLayer();
    const back: unknown = window.history.state?.back;
    if (typeof back === 'string' && back === router.resolve({ query }).fullPath) {
      router.back();
      return;
    }
    void router.replace({ query });
  }

  return { value, open, close };
}
