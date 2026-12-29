import { computed, inject, provide, ref, watch, type InjectionKey } from 'vue'
import { saveSheet } from 'src/game-systems/core/sheetAccess'
import { useSystemI18n } from 'src/game-systems/core/useSystemI18n'
import type { CombatTarget } from 'src/game-systems/combatTypes'
import type { SheetSummary } from 'src/game-systems/sheetSummary'
import notify from 'src/plugin/notify'
import session from 'src/plugin/localStorage'
import { t as tr } from 'src/plugin/i18n'
import { apiErrorMessage } from 'src/plugin/apiError'
import { CampaignStore } from 'src/stores/campaign'
import { ChatStore } from 'src/stores/chat'
import { CombatStore } from 'src/stores/combat'
import { MapStore } from 'src/stores/map'
import { TokenStore } from 'src/stores/token'
import { parseSheet, type SimpleJdrSheet, type SpellTier } from '../types'

export interface SimpleJdrSheetProps {
  characterId: string
  tokenId?: string | null | undefined
  inCombat: boolean | undefined
  target?: CombatTarget | null | undefined
  sheetData: string | null | undefined
  canEdit: boolean
  campaignId?: string | null | undefined
  authorId?: string | null | undefined
  compact?: boolean | undefined
}
export interface SimpleJdrSheetEmits {
  (e: 'updated', sheetData: string): void
  (e: 'summary', summary: SheetSummary): void
}

/** State and actions shared by the parts of the sheet: the parsed sheet, saving, rolls to the chat. */
export function createSheet(props: SimpleJdrSheetProps, emit: SimpleJdrSheetEmits) {
  const { st } = useSystemI18n('simple-jdr')
  const chatStore = ChatStore()
  const combatStore = CombatStore()
  const tokenStore = TokenStore()
  const mapStore = MapStore()
  const campaignStore = CampaignStore()
  const isMJ = computed(() => campaignStore.myRole === 'Owner' || campaignStore.myRole === 'GameMaster')
  const sheet = ref<SimpleJdrSheet>(parseSheet(props.sheetData))
  watch(() => props.sheetData, (val) => { sheet.value = parseSheet(val) })

  const canEdit = computed(() => props.canEdit)
  const campaignId = computed(() => props.campaignId)
  const inCombat = computed(() => props.inCombat)
  const target = computed(() => props.target)
  const characterId = computed(() => props.characterId)
  const isMage = computed(() => sheet.value.talent === 'mage_ne')

  /** Whether this user may change the target's sheet: the GM, or the player it belongs to. */
  function mayChange(t: CombatTarget): boolean {
    if (isMJ.value) return true
    const userId = session.getUser()?.id
    return !!userId && tokenStore.allTokens.find(tk => tk.id === t.tokenId)?.character?.owner?.id === userId
  }

  /** Open choice of a spell (by tier) or of a technique (by slot): choosing a talent closes both. */
  const pickerTier = ref<SpellTier | null>(null)
  const pickerTechSlot = ref<number | null>(null)

  async function patch(data: Record<string, unknown>) {
    try {
      const sheetData = await saveSheet({ characterId: props.characterId, tokenId: props.tokenId }, data)
      if (sheetData) { sheet.value = parseSheet(sheetData); emit('updated', sheetData) }
    } catch (e) { notify.errorNotify(tr('game.characterSheet.saveFailed', { reason: apiErrorMessage(e) })) }
  }
  async function patchField(field: string, value: unknown) { await patch({ [field]: value }) }

  async function say(text: string) {
    if (props.campaignId) await chatStore.sendMessage(text, props.campaignId, props.authorId)
  }
  async function sendRoll(formula: string, label: string) {
    await say(`${isMJ.value ? '/sr' : '/r'} ${formula} [${label}]`)
  }
  /** Hit points of a target in the combat panel. */
  async function updateTarget(participantId: string, currentHp: number) {
    if (combatStore.session && props.campaignId) {
      await combatStore.updateParticipant(props.campaignId, combatStore.session.id, participantId, { currentHp })
    }
  }

  /** Centre of a character's token on the map (visual effects). */
  function charPos(characterId?: string): { x: number; y: number } | null {
    if (!characterId) return null
    const gs = mapStore.gridSize
    for (const tokens of Object.values(tokenStore.tokensByStage)) {
      const t = tokens?.find(tk => tk.character?.id === characterId)
      if (t) return {
        x: t.positionX + (t.character?.tokenWidthCells ?? 1) * gs / 2,
        y: t.positionY + (t.character?.tokenHeightCells ?? 1) * gs / 2,
      }
    }
    return null
  }

  return {
    st, sheet, canEdit, campaignId, inCombat, target, characterId, isMage, pickerTier, pickerTechSlot,
    patch, patchField, say, sendRoll, updateTarget, mayChange, charPos,
  }
}

export type SimpleJdrSheetContext = ReturnType<typeof createSheet>
const key: InjectionKey<SimpleJdrSheetContext> = Symbol('simpleJdrSheet')

/** Called once by the sheet; its parts read the same state with `injectSheet`. */
export function provideSheet(props: SimpleJdrSheetProps, emit: SimpleJdrSheetEmits): SimpleJdrSheetContext {
  const context = createSheet(props, emit)
  provide(key, context)
  return context
}

export function injectSheet(): SimpleJdrSheetContext {
  const context = inject(key)
  if (!context) throw new Error('Part of the D20 Express sheet used outside of the sheet')
  return context
}
