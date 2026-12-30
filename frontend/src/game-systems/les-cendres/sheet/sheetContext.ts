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
import { parseSheet, type LesCendresSheet, type WeaponType } from '../types'

export const emptyWeapon = () => ({ name: '', type: 'melee' as WeaponType, damage: '1d6', ammoMax: 0 })

/** State and actions shared by the parts of the sheet: the parsed sheet, saving, rolls to the chat. */
export function createSheet(props: SheetStateProps, emit: (event: 'updated', sheetData: string) => void) {
  const { st } = useSystemI18n('les-cendres')
  const chatStore = ChatStore()
  const campaignStore = CampaignStore()
  const isMJ = computed(() => campaignStore.myRole === 'Owner' || campaignStore.myRole === 'GameMaster')
  const canEdit = computed(() => props.canEdit)
  const campaignId = computed(() => props.campaignId)
  const sheet = computed(() => parseSheet(props.sheetData))

  async function patch(fields: Partial<LesCendresSheet>) {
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

  // Kept here: a fight replaces the tabs by the short sheet, what was being typed must survive it.
  const weaponDraft = ref(emptyWeapon())
  const showWeaponForm = ref(false)
  const notesDraft = ref('')
  watch(() => sheet.value.notes, (v) => { notesDraft.value = v ?? '' }, { immediate: true })

  return { st, sheet, canEdit, campaignId, patch, roll, weaponDraft, showWeaponForm, notesDraft }
}

export type LesCendresSheetContext = ReturnType<typeof createSheet>
const key: InjectionKey<LesCendresSheetContext> = Symbol('lesCendresSheet')

/** Called once by the sheet; its parts read the same state with `injectSheet`. */
export function provideSheet(props: SheetComponentProps, emit: SheetComponentEmits): LesCendresSheetContext {
  const context = createSheet(props, (_event, sheetData) => emit('updated', sheetData))
  provide(key, context)
  return context
}

export function injectSheet(): LesCendresSheetContext {
  const context = inject(key)
  if (!context) throw new Error('Part of the Les Cendres sheet used outside of the sheet')
  return context
}
