import { ref, watch, type Ref } from 'vue'
import { useSystemMeta } from './useSystemMeta'

/**
 * Rules (Markdown) of a game system, loaded on demand while `active` is true, again when the
 * system or the app's language changes. A late answer for a system no longer shown is dropped.
 */
export function useSystemRules(key: Ref<string | null | undefined>, active: Ref<boolean>) {
  const meta = useSystemMeta()
  const markdown = ref('')
  const loading = ref(false)
  const error = ref(false)
  let request = 0

  watch([active, key, meta.lang], async ([isActive, k]) => {
    if (!isActive) return
    const mine = ++request
    loading.value = true
    error.value = false
    try {
      const md = await meta.loadRules(k)
      if (mine === request) markdown.value = md
    } catch {
      if (mine === request) { markdown.value = ''; error.value = true }
    } finally {
      if (mine === request) loading.value = false
    }
  }, { immediate: true })

  return { markdown, loading, error }
}
