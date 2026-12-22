import type { IGameSystemAdapter } from '../core/IGameSystemAdapter'
import type { SheetSummary } from '../sheetSummary'
import { CampaignStore } from 'src/stores/campaign'
import { bonusOf, gaugeOf, parseConfig, parseSheet, statValue } from './types'

/** Settings of the campaign being played (the GM's stats, gauges and dice). */
function config() {
  return parseConfig(CampaignStore().currentCampaign?.gameSystemConfig)
}

class GenericAdapter implements IGameSystemAdapter {
  getInitiativeDie(): number {
    return config().initiative.dieSides
  }

  /** The bonus of the stat chosen by the GM for the initiative, by its group's modifier (same rule as the server). */
  getInitiativeBonus(sheetData: string): number {
    const cfg = config()
    for (const g of cfg.groups) {
      const stat = g.stats.find((s) => s.id === cfg.initiative.statId)
      if (stat) return bonusOf(g.modifier, statValue(parseSheet(sheetData), stat))
    }
    return 0
  }

  getHp(sheetData: string): { current: number; max: number } {
    const sheet = parseSheet(sheetData)
    return { current: sheet.pvCurrent, max: sheet.pvMax }
  }

  getHpPatch(current: number): Record<string, unknown> {
    return { pvCurrent: current }
  }

  getDefense(sheetData: string): number {
    return parseSheet(sheetData).defense
  }

  getSummary(sheetData: string): SheetSummary {
    const sheet = parseSheet(sheetData)
    return {
      resources: [
        { key: 'hp', current: sheet.pvCurrent, max: sheet.pvMax, color: 'hp' },
        ...config().gauges.map((g) => ({ key: g.id, ...gaugeOf(sheet, g), color: 'default' as const })),
      ],
    }
  }
}

export const genericAdapter = new GenericAdapter()
