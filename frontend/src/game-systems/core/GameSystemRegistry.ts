import type { Component } from 'vue'
import type { IGameSystemAdapter } from './IGameSystemAdapter'
import type { SheetTheme } from './sheetTheme'
import type { UseSheetActions } from './sheetActions'
import type { SupportedLocale } from 'src/i18n'
import { currentLocale } from 'src/plugin/i18n'
import type { CombatParticipantDto } from 'src/interfaces/api/combat/combatParticipantDto'

/** Text given in every language of the app. */
export type Localized<T = string> = Record<SupportedLocale, T>

/**
 * A game system as the front knows it. Everything shown about it ships with its folder
 * (game-systems/<key>/): logo.svg, rules.fr.md / rules.en.md, short summary and genres
 * here. The server only says whether it is offered (GameSystemDefinition: visible,
 * deprecated, order). See game-systems-architecture.md.
 */
export interface GameSystemFrontend {
  key: string
  /** Name; per language only when it is a common noun (the generic system). */
  label: string | Localized
  sheetComponent: Component
  adapter: IGameSystemAdapter
  /** What the sheet can do from the shortcut bar, loaded on demand. Absent = free rolls only. See sheetActions.ts. */
  actions?: () => Promise<{ useSheetActions: UseSheetActions }>
  /** Own look of the sheet (accent, surfaces, fonts); absent = "Le Seuil" night and gold. See sheetTheme.ts. */
  theme?: SheetTheme
  /** Square emblem (URL of the system's logo.svg). */
  logo: string
  /** One or two sentences: what the system is about (picker cards, admin). */
  summary: Localized
  /** Short genre / feel labels (picker filters later). */
  genres: Localized<string[]>
  /** Full rules as Markdown, loaded on demand (its own chunk). */
  loadRules: (locale: SupportedLocale) => Promise<string>
  /**
   * Texts of the sheet and its data, per language (the system's own i18n.ts). Merged into
   * vue-i18n under `systems.<key>.*` when the system registers: read them with
   * useSystemI18n(key). Same message syntax as src/i18n (compiled by vue-i18n at run time).
   */
  messages?: Localized<Record<string, unknown>>
  /**
   * A catalog of ready-made characters (5E: the SRD creatures), opened from the Actors panel by the GM. The dialog
   * gets `campaignId` and `folderId` (null = no folder) and creates the characters itself.
   */
  actorCatalog?: { label: Localized; icon: string; dialog: Component }
  /**
   * Rewards of a combat (5E: Award XP), a button of the GM in the combat panel. The dialog gets `campaignId` and
   * `participants` (read when it opens). `offerAtEnd`: open it by itself when the GM ends a combat worth it.
   */
  combatReward?: {
    label: Localized
    icon: string
    dialog: Component
    offerAtEnd?: (participants: readonly CombatParticipantDto[]) => boolean
  }
}

type MessagesSink = (key: string, messages: Localized<Record<string, unknown>>) => void

class GameSystemFrontendRegistry {
  private readonly map = new Map<string, GameSystemFrontend>()
  private sink: MessagesSink | null = null

  register(def: GameSystemFrontend): void {
    if (this.map.has(def.key)) {
      console.warn(`[GameSystemRegistry] Already registered: ${def.key}`)
      return
    }
    this.map.set(def.key, def)
    if (def.messages && this.sink) this.sink(def.key, def.messages)
  }

  /** Called once by boot/i18n: hands every system's texts (now and later) to vue-i18n. */
  setMessagesSink(sink: MessagesSink): void {
    this.sink = sink
    for (const def of this.map.values()) if (def.messages) sink(def.key, def.messages)
  }

  get(key: string): GameSystemFrontend | undefined {
    return this.map.get(key)
  }

  all(): GameSystemFrontend[] {
    return [...this.map.values()]
  }

  /** Name in the app's language; `fallback` for a system without front code. */
  getLabel(key: string, fallback = key): string {
    const label = this.map.get(key)?.label ?? fallback
    return typeof label === 'string' ? label : label[currentLocale()]
  }

  has(key: string): boolean {
    return this.map.has(key)
  }
}

export const gameSystemRegistry = new GameSystemFrontendRegistry()
