import { ref } from 'vue'
import { saveSheet, targetSheetRef } from 'src/game-systems/core/sheetAccess'
import { vfxBus } from 'src/game-systems/vfxBus'
import { SPELLS, type SpellKey } from '../types'
import { spellVFX } from '../vfx'
import { evalFormula } from './dice'
import { injectSheet, type SimpleJdrSheetContext } from './sheetContext'

export const SPELL_ICONS: Record<SpellKey, string> = {
  projectile_magique: 'mdi-lightning-bolt', givre: 'mdi-snowflake', eclair: 'mdi-weather-lightning',
  soin: 'mdi-heart-plus', bouclier: 'mdi-shield-star', lien_mystique: 'mdi-link-variant',
  explosion: 'mdi-fire', tempete: 'mdi-weather-tornado', resurrection: 'mdi-shimmer',
}

/** Casting a spell: its cost, its effect on the map, damage or healing on the target of the fight. */
export function useSpellCasting(context: SimpleJdrSheetContext = injectSheet()) {
  const { st, sheet, campaignId, inCombat, target, characterId, patch, say, sendRoll, updateTarget, mayChange, charPos } = context
  const casting = ref<SpellKey | null>(null)

  async function castSpell(key: SpellKey) {
    const spell = SPELLS[key]
    if (!spell || sheet.value.manaCurrent < spell.cost) return
    casting.value = key
    try {
      await patch({ manaCurrent: sheet.value.manaCurrent - spell.cost })
      if (!campaignId.value) return
      const e = sheet.value.esprit
      const sign = e >= 0 ? `+${e}` : `${e}`
      const srcPos = charPos(characterId.value)
      const tgtPos = charPos(target.value?.characterId)
      const fx = spellVFX(key, tgtPos?.x ?? srcPos?.x ?? 0, tgtPos?.y ?? srcPos?.y ?? 0, srcPos?.x, srcPos?.y)
      fx.forEach(f => vfxBus.emit(f))
      switch (key) {
        case 'projectile_magique': await applyDmgSpell(`1d4${e !== 0 ? sign : ''}`, st('spells.projectile_magique.chat')); break
        case 'givre':              await applyDmgSpell('1d4', st('spells.givre.chat')); break
        case 'eclair':             await applyDmgSpell('1d4', st('spells.eclair.chat')); break
        case 'soin':               await applyHealSpell('1d8', st('spells.soin.chat'), false); break
        case 'bouclier':           await say(st('spells.bouclier.chat')); break
        case 'lien_mystique':      await say(st('spells.lien_mystique.chat')); break
        case 'explosion':          await sendRoll(`1d10${e !== 0 ? sign : ''}`, st('spells.explosion.chat')); break
        case 'tempete':            await sendRoll('2d6', st('spells.tempete.chat')); break
        case 'resurrection':       await applyHealSpell('1d8', st('spells.resurrection.chat'), true); break
      }
    } finally { casting.value = null }
  }

  /** With a target in a fight: takes the damage off it. Otherwise a plain roll to the chat. */
  async function applyDmgSpell(formula: string, label: string) {
    if (!campaignId.value) return
    const t = inCombat.value && target.value?.characterId ? target.value : null
    if (t) {
      const { total: dmg, detail } = evalFormula(formula)
      // Someone else's character: the damage is said, the GM takes it off.
      if (!mayChange(t)) return say(st('chat.dmgOnFoe', { label, name: t.name, detail, dmg }))
      const newHp = Math.max(0, (t.currentHp ?? 0) - dmg)
      await saveSheet(targetSheetRef(t), { pvCurrent: newHp })
      await updateTarget(t.participantId, newHp)
      let msg = st('chat.dmgOnTarget', { label, name: t.name, detail, dmg, hp: newHp, max: t.maxHp ?? '?' })
      if (newHp === 0) msg += ` ${st('chat.unconscious')}`
      await say(msg)
    } else {
      await sendRoll(formula, label)
    }
  }

  /** Heals the target if there is one, else oneself; `targetOnly`: a target is needed (resurrection). */
  async function applyHealSpell(formula: string, label: string, targetOnly: boolean) {
    if (!campaignId.value) return
    const { total: heal, detail } = evalFormula(formula)
    const t = target.value?.characterId ? target.value : null
    if (!t && targetOnly) {
      await say(st('chat.noTarget', { label }))
      return
    }
    if (t && !mayChange(t)) return say(st('chat.healOther', { label, name: t.name, detail, heal }))
    if (t) {
      const newHp = Math.min(t.maxHp ?? 999, (t.currentHp ?? 0) + heal)
      await saveSheet(targetSheetRef(t), { pvCurrent: newHp })
      await updateTarget(t.participantId, newHp)
      await say(st('chat.healTarget', { label, name: t.name, detail, heal, hp: newHp, max: t.maxHp ?? '?' }))
    } else {
      const newHp = Math.min(sheet.value.pvMax, sheet.value.pvCurrent + heal)
      await patch({ pvCurrent: newHp })
      await say(st('chat.healSelf', { label, detail, heal, hp: newHp, max: sheet.value.pvMax }))
    }
  }

  return { casting, castSpell }
}
