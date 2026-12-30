import { computed, ref } from 'vue'
import { readPublicSheet, saveSheet, targetSheetRef } from 'src/game-systems/core/sheetAccess'
import { vfxBus } from 'src/game-systems/vfxBus'
import { isRaging, RAGE_DAMAGE, WEAPONS, type StatKey } from '../types'
import { attackVFX, deathVFX } from '../vfx'
import { d20, evalFormula } from './dice'
import { injectSheet, type SimpleJdrSheetContext } from './sheetContext'

interface AttackConfig { labelKey: string; atkStat: StatKey; dmgStat: StatKey; icon: string; cssClass: string; col: number }

/**
 * Attacks of the talent and the weapon; on a target: hit or miss against its defense, damage taken off.
 * `context`: given by the shortcuts, which run without the sheet.
 */
export function useAttacks(context: SimpleJdrSheetContext = injectSheet()) {
  const { st, sheet, campaignId, target, characterId, say, sendRoll, updateTarget, mayChange, charPos } = context
  const resolving = ref(false)

  const attackConfigs = computed((): AttackConfig[] => {
    const talent = sheet.value.talent
    const hasArc = sheet.value.weapon === 'arc'
    if (talent === 'tireur') {
      return hasArc
        ? [{ labelKey: 'aimedShot', atkStat: 'agilite', dmgStat: 'agilite', icon: 'mdi-bow-arrow', cssClass: 'atk-range',     col: 12 }]
        : [
            { labelKey: 'aimedShot', atkStat: 'agilite', dmgStat: 'agilite', icon: 'mdi-bow-arrow', cssClass: 'atk-range',     col: 8 },
            { labelKey: 'melee',    atkStat: 'force',   dmgStat: 'force',   icon: 'mdi-sword',     cssClass: 'atk-melee-sec', col: 4 },
          ]
    }
    if (hasArc) {
      return [{ labelKey: 'shot', atkStat: 'agilite', dmgStat: 'agilite', icon: 'mdi-bow-arrow', cssClass: 'atk-range', col: 12 }]
    }
    switch (talent) {
      case 'berserker': return [{ labelKey: 'fierce', atkStat: 'force',   dmgStat: 'force',   icon: 'mdi-axe',                cssClass: 'atk-berserker',  col: 12 }]
      case 'agile':     return [{ labelKey: 'quick', atkStat: 'agilite', dmgStat: 'agilite', icon: 'mdi-run-fast',            cssClass: 'atk-agile',      col: 12 }]
      case 'mage_ne':   return [{ labelKey: 'strike', atkStat: 'force',   dmgStat: 'force',   icon: 'mdi-hand-pointing-right', cssClass: 'atk-mage-melee', col: 12 }]
      default: return [
        { labelKey: 'melee',    atkStat: 'force',   dmgStat: 'force',   icon: 'close_fullscreen', cssClass: 'atk-melee',  col: 6 },
        { labelKey: 'ranged', atkStat: 'agilite', dmgStat: 'agilite', icon: 'arrow_outward',     cssClass: 'atk-range', col: 6 },
      ]
    }
  })

  /** What the rage adds to every attack, shown on their buttons. */
  const damageBonus = computed(() => (isRaging(sheet.value) ? RAGE_DAMAGE : 0))

  async function resolveAttack(config: AttackConfig) {
    if (!campaignId.value) return
    const atkStat = sheet.value[config.atkStat]
    const talentBonus = sheet.value.talent === 'tireur' && config.atkStat === 'agilite' ? 2 : 0
    const totalBonus = atkStat + talentBonus
    const bonusStr = totalBonus > 0 ? `+${totalBonus}` : totalBonus < 0 ? `${totalBonus}` : ''
    const atkFormula = `1d20${bonusStr}`
    const rageBonus = damageBonus.value
    // A single bonus: neither evalFormula nor the server's dice read "1d8+3+2".
    const dmgBonus = sheet.value[config.dmgStat] + rageBonus
    const weaponD = sheet.value.weapon ? WEAPONS[sheet.value.weapon].dice : '1d4'
    const dmgFormula = `${weaponD}${dmgBonus > 0 ? '+' : ''}${dmgBonus || ''}`

    const label = st(`attack.${config.labelKey}`)
    const t = target.value
    if (!t) {
      await sendRoll(atkFormula, label)
      await sendRoll(dmgFormula, `${st('chat.damageRoll', { label })}${rageBonus > 0 ? ` ${st('chat.rage')}` : ''}`)
      return
    }
    resolving.value = true
    try {
      const die = d20(), total = die + totalBonus
      const isNat20 = die === 20, isNat1 = die === 1
      // Defense hidden from the players: the GM says whether it hits, the damage is rolled all the same.
      const blind = t.defense === undefined && !!readPublicSheet(targetSheetRef(t))
      const defense = t.defense ?? 10
      const hit = isNat20 || (!isNat1 && (blind || total >= defense))
      let msg = st(blind ? 'chat.attackBlind' : 'chat.attack', { label, name: t.name, def: defense, die, bonus: bonusStr, total })
      if (isNat20) msg += ` ${st('chat.crit')}`
      else if (isNat1) msg += ` ${st('chat.fumble')}`
      else if (hit && !blind) msg += ` ${st('chat.hit')}`
      else if (!blind) msg += ` ${st('chat.miss')}`
      const srcPos = charPos(characterId.value)
      const tgtPos = charPos(t.characterId)
      if (tgtPos) {
        for (const fx of attackVFX(hit, isNat20, isNat1, tgtPos.x, tgtPos.y, srcPos?.x, srcPos?.y))
          vfxBus.emit(fx)
      }
      if (hit && t.characterId) {
        const { total: rawDmg, detail: dmgDetail } = evalFormula(dmgFormula)
        const dmg = isNat20 ? rawDmg * 2 : rawDmg
        msg += ` ${st('chat.damage', { detail: dmgDetail, extra: `${isNat20 ? ' ×2' : ''}${rageBonus > 0 ? ` (${st('chat.rageBonus', { n: rageBonus })})` : ''}`, dmg })}`
        // Someone else's character: the damage is said, the GM takes it off.
        if (mayChange(t)) {
          const newHp = Math.max(0, (t.currentHp ?? 0) - dmg)
          msg += ` ${st('chat.targetHpAfter', { name: t.name, hp: newHp, max: t.maxHp ?? '?' })}`
          await saveSheet(targetSheetRef(t), { pvCurrent: newHp })
          await updateTarget(t.participantId, newHp)
          if (newHp === 0) {
            msg += ` ${st('chat.unconscious')}`
            if (tgtPos) vfxBus.emit(deathVFX(tgtPos.x, tgtPos.y))
          }
        }
      }
      await say(msg)
    } finally { resolving.value = false }
  }

  return { attackConfigs, damageBonus, resolving, resolveAttack }
}
