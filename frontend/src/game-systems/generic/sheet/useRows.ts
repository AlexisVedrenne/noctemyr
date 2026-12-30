import { computed } from 'vue'
import {
  VALUE_MAX, VALUE_MIN, bonusOf, clamp, rollFor, signed, statValue, type GenericGroup, type Modifier,
} from '../types'
import { injectSheet, type GenericSheetContext } from './sheetContext'

export interface Row {
  id: string; name: string; value: number; own: boolean
  /** Big number: the bonus added to the die, or the value itself (roll under). */
  main: string
  /** The value in small when the big number is a converted bonus; null when they are the same. */
  sub: string | null
  formula: string
}

/** Rows of a group: its stats, then this character's own lines. `context`: given by the shortcuts, which run without the sheet. */
export function useRows(context: GenericSheetContext = injectSheet()) {
  const { t, config, sheet, patch } = context

  function makeRow(id: string, name: string, value: number, own: boolean, modifier: Modifier): Row {
    const under = config.value.rollMode === 'under'
    const converted = !under && modifier !== 'value'
    return {
      id, name, value, own,
      main: under ? String(value) : signed(bonusOf(modifier, value)),
      sub: converted ? String(value) : null,
      formula: rollFor(config.value, value, name, modifier),
    }
  }

  function rowsOf(group: GenericGroup): Row[] {
    return [
      ...group.stats.map((s) => makeRow(s.id, s.name, statValue(sheet.value, s), false, group.modifier)),
      ...sheet.value.extras.filter((x) => x.groupId === group.id).map((x) => makeRow(x.id, x.name, x.value, true, group.modifier)),
    ]
  }

  const looseExtras = computed(() => {
    const groups = new Set(config.value.groups.map((g) => g.id))
    return sheet.value.extras.filter((x) => !x.groupId || !groups.has(x.groupId)).map((x) => makeRow(x.id, x.name, x.value, true, 'value'))
  })

  /** "≤ value" in roll-under mode, the modifier's name otherwise (nothing for "as is"). */
  function modeHint(group: GenericGroup): string {
    if (config.value.rollMode === 'under') return t('game.genericSheet.hintUnder', { die: `d${config.value.dieSides}` })
    return group.modifier === 'value' ? '' : t(`game.genericSheet.hint_${group.modifier}`)
  }

  function setRow(row: Row, value: number) {
    const v = clamp(value, VALUE_MIN, VALUE_MAX)
    if (row.own) void patch({ extras: sheet.value.extras.map((x) => (x.id === row.id ? { ...x, value: v } : x)) })
    else void patch({ values: { [row.id]: v } })
  }
  function removeExtra(id: string) {
    void patch({ extras: sheet.value.extras.filter((x) => x.id !== id) })
  }

  return { rowsOf, looseExtras, modeHint, setRow, removeExtra }
}
