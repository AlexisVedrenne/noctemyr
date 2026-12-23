import { computed } from 'vue'
import { injectSheet } from './sheetContext'

/** Hit points, and the resource of the talent (mana, fury, focus, momentum) with its look. */
export function useResource() {
  const { st, sheet, patch } = injectSheet()

  const resourceStyle = computed(() => {
    switch (sheet.value.talent) {
      case 'mage_ne':   return { icon: 'auto_awesome',  label: st('res.mana'),  dark: '#5b21b6', main: '#8b5cf6', text: '#c4b5fd' }
      case 'berserker': return { icon: 'mdi-fire',       label: st('res.fury'), dark: '#b91c1c', main: '#ef4444', text: '#fca5a5' }
      case 'tireur':    return { icon: 'mdi-crosshairs', label: st('res.focus'), dark: '#b45309', main: '#f59e0b', text: '#fde68a' }
      case 'agile':     return { icon: 'mdi-run-fast',   label: st('res.momentum'),  dark: '#0e7490', main: '#06b6d4', text: '#a5f3fc' }
      default:          return { icon: 'bolt',            label: st('res.energy'), dark: '#4b5563', main: '#6b7280', text: '#d1d5db' }
    }
  })
  const hpPercent = computed(() => sheet.value.pvMax > 0 ? Math.min(100, (sheet.value.pvCurrent / sheet.value.pvMax) * 100) : 0)
  const manaPercent = computed(() => sheet.value.manaMax > 0 ? Math.min(100, (sheet.value.manaCurrent / sheet.value.manaMax) * 100) : 0)

  async function adjustPv(delta: number) { await patch({ pvCurrent: sheet.value.pvCurrent + delta }) }
  async function adjustMana(delta: number) { await patch({ manaCurrent: sheet.value.manaCurrent + delta }) }

  return { resourceStyle, hpPercent, manaPercent, adjustPv, adjustMana }
}
