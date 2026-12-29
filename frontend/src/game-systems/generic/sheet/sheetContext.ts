import { computed, inject, provide, ref, watch, type InjectionKey } from 'vue'
import { useI18n } from 'vue-i18n'
import { saveSheet } from 'src/game-systems/core/sheetAccess'
import type { CombatTarget } from 'src/game-systems/combatTypes'
import type { SheetSummary } from 'src/game-systems/sheetSummary'
import notify from 'src/plugin/notify'
import { apiErrorMessage } from 'src/plugin/apiError'
import { CampaignStore } from 'src/stores/campaign'
import { ChatStore } from 'src/stores/chat'
import { parseConfig, parseSheet, type GenericConfig, type GenericSheet } from '../types'

export interface GenericSheetProps {
  characterId: string
  tokenId?: string | null | undefined
  inCombat: boolean | undefined
  target?: CombatTarget | null | undefined
  sheetData: string | null | undefined
  canEdit: boolean
  campaignId?: string | null | undefined
  authorId?: string | null | undefined
  compact?: boolean | undefined
  /** Settings shown instead of the campaign's (live preview of the settings editor: nothing saved). */
  config?: GenericConfig | null | undefined
}
export interface GenericSheetEmits {
  (e: 'updated', sheetData: string): void
  (e: 'summary', summary: SheetSummary): void
}

/** State and actions shared by the parts of the sheet: settings, parsed sheet, saving, rolls to the chat. */
export function createSheet(props: GenericSheetProps, emit: GenericSheetEmits) {
  const { t } = useI18n()
  const chatStore = ChatStore()
  const campaignStore = CampaignStore()
  const isMJ = computed(() => campaignStore.myRole === 'Owner' || campaignStore.myRole === 'GameMaster')

  const config = computed(() => props.config ?? parseConfig(campaignStore.currentCampaign?.gameSystemConfig))
  const sheet = ref<GenericSheet>(parseSheet(props.sheetData))
  watch(() => props.sheetData, (v) => { sheet.value = parseSheet(v) })
  const canEdit = computed(() => props.canEdit)
  const campaignId = computed(() => props.campaignId)

  /** The server checks and clamps; values and gauges merge key by key. */
  async function patch(data: Record<string, unknown>) {
    if (props.config) return
    try {
      const sheetData = await saveSheet({ characterId: props.characterId, tokenId: props.tokenId }, data)
      if (sheetData) { sheet.value = parseSheet(sheetData); emit('updated', sheetData) }
    } catch (e) {
      notify.errorNotify(t('game.characterSheet.saveFailed', { reason: apiErrorMessage(e) }))
    }
  }

  /** Roll to the chat (the GM's are secret, like the other sheets). */
  async function sendRoll(formulaWithLabel: string) {
    if (!props.campaignId) return
    const prefix = isMJ.value ? '/sr' : '/r'
    await chatStore.sendMessage(`${prefix} ${formulaWithLabel}`, props.campaignId, props.authorId)
  }

  /** The group a line is being added to (one at a time), and its name. */
  const addingTo = ref<string | null>(null)
  const newExtra = ref('')

  return { t, config, sheet, canEdit, campaignId, patch, sendRoll, addingTo, newExtra }
}

export type GenericSheetContext = ReturnType<typeof createSheet>
const key: InjectionKey<GenericSheetContext> = Symbol('genericSheet')

/** Called once by the sheet; its parts read the same state with `injectSheet`. */
export function provideSheet(props: GenericSheetProps, emit: GenericSheetEmits): GenericSheetContext {
  const context = createSheet(props, emit)
  provide(key, context)
  return context
}

export function injectSheet(): GenericSheetContext {
  const context = inject(key)
  if (!context) throw new Error('Part of the generic sheet used outside of the sheet')
  return context
}
