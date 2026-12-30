import type { SheetAction, UseSheetActions } from 'src/game-systems/core/sheetActions'
import { createSheet } from './sheet/sheetContext'
import { useRows, type Row } from './sheet/useRows'

/** What the shortcut bar can do: every line of the GM's groups, the character's own lines, the abilities with a roll. */
export const useSheetActions: UseSheetActions = (props) => {
  const context = createSheet(props, () => {})
  const { t, config, sheet, sendRoll } = context
  const { rowsOf, looseExtras } = useRows(context)

  const ofRow = (row: Row, group: string): SheetAction => ({
    key: `stat.${row.id}`, group, label: row.name, icon: 'mdi-dice-d20-outline', hint: row.main,
    run: () => sendRoll(row.formula),
  })

  return () => [
    ...config.value.groups.flatMap((group) => rowsOf(group).map((row) => ofRow(row, group.name))),
    ...looseExtras.value.map((row) => ofRow(row, t('game.genericSheet.otherLines'))),
    ...sheet.value.abilities.filter((a) => a.roll).map((a) => ({
      key: `ability.${a.id}`, group: t('game.genericSheet.abilities'), label: a.name, icon: 'mdi-star-four-points-outline', hint: a.roll,
      run: () => sendRoll(`${a.roll} [${a.name}]`),
    })),
  ]
}
