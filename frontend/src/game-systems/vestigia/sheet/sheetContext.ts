import { computed, inject, provide, ref, watch, type InjectionKey } from 'vue'
import type { SheetComponentProps, SheetComponentEmits, SheetStateProps } from '../../core/ISheetComponentProps'
import { saveSheet } from '../../core/sheetAccess'
import { useSystemI18n } from '../../core/useSystemI18n'
import { ChatStore } from 'src/stores/chat'
import { CampaignStore } from 'src/stores/campaign'
import notify from 'src/plugin/notify'
import { t as tr } from 'src/plugin/i18n'
import { apiErrorMessage } from 'src/plugin/apiError'
import type { ChatMessageDto } from 'src/interfaces/api/world/chatMessageDto'
import { parseSheet, type VestigiaSheet, type WeaponType } from '../types'

export const emptyWeapon = () => ({ name: '', type: 'standard' as WeaponType })

/** State and actions shared by the parts of the sheet: the parsed sheet, saving, rolls to the chat. */
export function createSheet(props: SheetStateProps, emit: (event: 'updated', sheetData: string) => void) {
  const { st } = useSystemI18n('vestigia')
  const chatStore = ChatStore()
  const campaignStore = CampaignStore()
  const isMJ = computed(() => campaignStore.myRole === 'Owner' || campaignStore.myRole === 'GameMaster')
  const canEdit = computed(() => props.canEdit)
  const campaignId = computed(() => props.campaignId)
  const sheet = computed(() => parseSheet(props.sheetData))

  // Typed here, saved when leaving the field. Kept here: a fight replaces the form by the short sheet.
  const affinityDraft = ref('')
  watch(() => sheet.value.affinity, (v) => { affinityDraft.value = v ?? '' }, { immediate: true })
  const weaponDraft = ref(emptyWeapon())

  async function patch(fields: Partial<VestigiaSheet>) {
    try {
      const sheetData = await saveSheet({ characterId: String(props.characterId), tokenId: props.tokenId }, fields)
      if (sheetData) emit('updated', sheetData)
    } catch (e) { notify.errorNotify(tr('game.characterSheet.saveFailed', { reason: apiErrorMessage(e) })) }
  }

  /** Roll to the chat (the GM's are secret); null outside of a game. */
  async function roll(formula: string, label: string): Promise<ChatMessageDto | null> {
    if (!props.campaignId) return null
    return chatStore.sendMessage(`${isMJ.value ? '/sr' : '/r'} ${formula} [${label}]`, props.campaignId, String(props.authorId))
  }

  return { st, sheet, canEdit, campaignId, patch, roll, affinityDraft, weaponDraft }
}

export type VestigiaSheetContext = ReturnType<typeof createSheet>
const key: InjectionKey<VestigiaSheetContext> = Symbol('vestigiaSheet')

/** Called once by the sheet; its parts read the same state with `injectSheet`. */
export function provideSheet(props: SheetComponentProps, emit: SheetComponentEmits): VestigiaSheetContext {
  const context = createSheet(props, (_event, sheetData) => emit('updated', sheetData))
  provide(key, context)
  return context
}

export function injectSheet(): VestigiaSheetContext {
  const context = inject(key)
  if (!context) throw new Error('Part of the Vestigia sheet used outside of the sheet')
  return context
}
