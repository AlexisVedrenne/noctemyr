import { ref, watch } from 'vue'

const KEY = 'noctaris:rules-wide'

function read(): boolean {
  try { return localStorage.getItem(KEY) === 'true' } catch { return false }
}

/** Rules panel of the game widened (remembered on this device, shared by the page and the panel). */
const wide = ref(read())
watch(wide, (v) => { try { localStorage.setItem(KEY, String(v)) } catch { /* private mode */ } })

export function useRulesWidth() {
  return { wide, toggle: () => { wide.value = !wide.value } }
}
