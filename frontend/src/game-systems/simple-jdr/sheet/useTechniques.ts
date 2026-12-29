import { ref } from 'vue'
import { vfxBus } from 'src/game-systems/vfxBus'
import { TECHNIQUES, type TechniqueKey } from '../types'
import { techniqueVFX } from '../vfx'
import { evalFormula } from './dice'
import { injectSheet, type SimpleJdrSheetContext } from './sheetContext'

/** Using a technique: its cost, its effect on the map, what it says or rolls in the chat. */
export function useTechniques(context: SimpleJdrSheetContext = injectSheet()) {
  const { st, sheet, campaignId, characterId, patch, say, sendRoll, charPos } = context
  const usingTechnique = ref<TechniqueKey | null>(null)

  async function applyTechnique(key: TechniqueKey) {
    if (!campaignId.value) return
    const cost = TECHNIQUES[key].cost
    if (sheet.value.manaCurrent < cost) return
    usingTechnique.value = key
    try {
      await patch({ manaCurrent: sheet.value.manaCurrent - cost })
      const techPos = charPos(characterId.value)
      if (techPos) techniqueVFX(key, techPos.x, techPos.y).forEach(f => vfxBus.emit(f))
      switch (key) {
        case 'frappe_puissante': await sendRoll('1d4', st('techniques.frappe_puissante.chat')); break
        case 'parade':
        case 'cri_de_guerre':
        case 'tir_precis':
        case 'esquive':
        case 'riposte':
        case 'intimidation':     await say(st(`techniques.${key}.chat`)); break
        case 'premiers_secours': {
          const { total: heal, detail } = evalFormula('1d4')
          const newHp = Math.min(sheet.value.pvMax, sheet.value.pvCurrent + heal)
          await patch({ pvCurrent: newHp })
          await say(st('chat.healSelf', { label: st('techniques.premiers_secours.chat'), detail, heal, hp: newHp, max: sheet.value.pvMax }))
          break
        }
      }
    } finally { usingTechnique.value = null }
  }

  return { usingTechnique, applyTechnique }
}
