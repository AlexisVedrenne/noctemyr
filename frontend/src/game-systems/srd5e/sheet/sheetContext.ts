import { computed, inject, onScopeDispose, provide, ref, type InjectionKey } from 'vue'
import type { SheetComponentProps, SheetComponentEmits } from '../../core/ISheetComponentProps'
import { saveSheet } from '../../core/sheetAccess'
import { useSystemI18n } from '../../core/useSystemI18n'
import { ChatStore } from 'src/stores/chat'
import { CampaignStore } from 'src/stores/campaign'
import notify from 'src/plugin/notify'
import { t as tr } from 'src/plugin/i18n'
import { apiErrorMessage } from 'src/plugin/apiError'
import type { ChatMessageDto } from 'src/interfaces/api/world/chatMessageDto'
import { CLASSES, type Ability } from '../data'
import { combineMode, d20Formula, type AdvReason, type DisReason, type RollMode } from '../rules'
import { parseSheet, type Srd5eSheet } from '../types'
import { sheetMemory } from './sheetMemory'

export type SheetTab = 'main' | 'combat' | 'spells' | 'features'

/** What the sheet needs to roll: given by the open sheet, or by the shortcuts. */
export interface Srd5eSheetProps {
  characterId: number | string
  tokenId?: string | null | undefined
  sheetData: string | null | undefined
  canEdit: boolean
  campaignId: string | null | undefined
  authorId: number | string
  target: SheetComponentProps['target']
}

/** State and actions shared by the parts of the 5E sheet: the parsed sheet, saving, rolls to the chat. */
export function createSheet(props: Srd5eSheetProps, emit: (event: 'updated', sheetData: string) => void) {
  const { st } = useSystemI18n('srd5e')
  const chatStore = ChatStore()
  const campaignStore = CampaignStore()
  const isMJ = computed(() => campaignStore.myRole === 'Owner' || campaignStore.myRole === 'GameMaster')

  const s = computed(() => parseSheet(props.sheetData))
  const cls = computed(() => CLASSES[s.value.classKey])
  const canEdit = computed(() => props.canEdit)
  const canRoll = computed(() => !!props.campaignId)
  const target = computed(() => props.target)
  const tab = ref<SheetTab>('main')

  async function patch(fields: Partial<Record<keyof Srd5eSheet, unknown>>) {
    try {
      const sheetData = await saveSheet({ characterId: String(props.characterId), tokenId: props.tokenId }, fields)
      if (sheetData) emit('updated', sheetData)
    } catch (e) { notify.errorNotify(tr('game.characterSheet.saveFailed', { reason: apiErrorMessage(e) })) }
  }

  // ── Rolls ─────────────────────────────────────────────────────────────

  /** Mode chosen at the top of the sheet; Shift = Advantage, Ctrl (Cmd) = Disadvantage for one click. */
  const memory = computed(() => sheetMemory(props.characterId, props.tokenId))
  const rollMode = computed<RollMode>({ get: () => memory.value.mode, set: (mode) => { memory.value.mode = mode } })
  function modeFor(e?: MouseEvent | KeyboardEvent): RollMode {
    if (e?.shiftKey) return 'adv'
    if (e?.ctrlKey || e?.metaKey) return 'dis'
    return rollMode.value
  }

  async function send(formula: string, label: string): Promise<ChatMessageDto | null> {
    if (!props.campaignId) return null
    return chatStore.sendMessage(`${isMJ.value ? '/sr' : '/r'} ${formula} [${label}]`, props.campaignId, String(props.authorId))
  }
  /** A line of text to the chat (a GM's stay secret: nothing sent). */
  async function say(text: string): Promise<void> {
    if (!props.campaignId || isMJ.value) return
    await chatStore.sendMessage(text, props.campaignId, String(props.authorId))
  }
  /** A line of text to the chat, whoever writes it. */
  async function announce(text: string): Promise<void> {
    if (props.campaignId) await chatStore.sendMessage(text, props.campaignId, String(props.authorId))
  }

  /**
   * A D20 Test: the mode chosen, Disadvantage forced by the rules (Advantage + Disadvantage cancel out),
   * the Exhaustion penalty, the label in the language of who rolls (with the reason of a forced Disadvantage).
   */
  function rollD20(e: MouseEvent | KeyboardEvent | undefined, bonus: number, label: string, reasons: DisReason[] = [], adv: AdvReason[] = []) {
    const chosen = modeFor(e)
    const mode = combineMode(chosen, reasons.length > 0, adv.length > 0)
    const advText = adv.map((r) => st(`advReason.${r}`)).join(', ')
    let full = label
    if (reasons.length && (chosen === 'adv' || adv.length)) full = st('roll.cancelled', { label, reasons: [reasonText(reasons), advText].filter(Boolean).join(', ') })
    else if (reasons.length) full = st('roll.forcedDis', { label, reasons: reasonText(reasons) })
    else if (adv.length && chosen === 'dis') full = st('roll.cancelled', { label, reasons: advText })
    else if (adv.length) full = st('rollX.forcedAdv', { label, reasons: advText })
    else if (mode !== 'normal') full = st('roll.modeSuffix', { label, mode: st(`mode.${mode}`) })
    return send(d20Formula(bonus, mode, s.value.exhaustion), full)
  }
  const reasonText = (reasons: DisReason[]) => reasons.map((r) => st(`disReason.${r}`)).join(', ')
  /** Advantage given by a feature or a trait, shown on the row (▲, its reasons on hover). */
  const advTitle = (reasons: AdvReason[]) => (reasons.length ? st('advBadge', { reasons: reasons.map((r) => st(`advReason.${r}`)).join(', ') }) : '')
  /** Reasons of a forced Disadvantage, shown on the row ("" = none). */
  const disTitle = (reasons: DisReason[]) => (reasons.length ? st('disBadge', { reasons: reasonText(reasons) }) : '')

  const abilityName = (a: Ability) => st(`abilities.${a}`)

  /** Attacks whose last roll was a Critical Hit: their next damage doubles the dice. */
  const critReady = computed(() => memory.value.crit)

  return {
    st, isMJ, s, cls, canEdit, canRoll, target, tab, patch, rollMode, send, say, announce, rollD20,
    advTitle, disTitle, abilityName, critReady,
  }
}

export type Srd5eSheetContext = ReturnType<typeof createSheet>
const key: InjectionKey<Srd5eSheetContext> = Symbol('srd5eSheet')

/** Called once by the sheet; its parts read the same state with `injectSheet`. */
export function provideSheet(props: SheetComponentProps, emit: SheetComponentEmits): Srd5eSheetContext {
  const context = createSheet(props, (_event, sheetData) => emit('updated', sheetData))
  // The mode is only shown on the open sheet: it must not go on once it is closed.
  if (!props.compact) onScopeDispose(() => { context.rollMode.value = 'normal' })
  provide(key, context)
  return context
}

export function injectSheet(): Srd5eSheetContext {
  const context = inject(key)
  if (!context) throw new Error('Part of the 5E sheet used outside of the sheet')
  return context
}
