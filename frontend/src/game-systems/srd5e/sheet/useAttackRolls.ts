import { keptD20 } from 'src/utils/chatRoll'
import type { Ability } from '../data'
import { abilityMod, armorUntrained, damageFormula, spellAbility, type DisReason } from '../rules'
import type { Srd5eAttack } from '../types'
import { injectSheet, type Srd5eSheetContext } from './sheetContext'

/** Rolls of the attacks typed by hand. `context`: given by the shortcuts, which run without the sheet. */
export function useAttackRolls(context: Srd5eSheetContext = injectSheet()) {
  const { s, st, target, send, rollD20, critReady } = context

  function attackAbility(a: Srd5eAttack): Ability {
    return a.ability === 'spell' ? (spellAbility(s.value) ?? 'int') : a.ability
  }
  const attackBonus = (a: Srd5eAttack) => abilityMod(s.value, attackAbility(a)) + (a.proficient ? s.value.proficiencyBonus : 0) + a.bonus
  const damageMod = (a: Srd5eAttack) => (a.addModifier ? abilityMod(s.value, attackAbility(a)) : 0)
  const attackIcon = (a: Srd5eAttack) => (a.ability === 'spell' ? 'mdi-auto-fix' : a.ability === 'dex' ? 'mdi-bow-arrow' : 'mdi-sword')
  /** Null when what was typed is not dice. */
  const attackDamage = (a: Srd5eAttack) => damageFormula(a.damage, damageMod(a), !!critReady.value[a.id])

  /** Strength or Dexterity: Disadvantage in an armor without training. */
  const attackDis = (a: Srd5eAttack): DisReason[] => (armorUntrained(s.value) && ['str', 'dex'].includes(attackAbility(a)) ? ['armor'] : [])
  async function rollAttack(e: MouseEvent | KeyboardEvent | undefined, a: Srd5eAttack) {
    const t = target.value
    const label = t ? st('roll.attackOn', { name: a.name, target: t.name, ac: t.defense ?? '?' }) : st('roll.attack', { name: a.name })
    const msg = await rollD20(e, attackBonus(a), label, attackDis(a))
    if (msg) critReady.value[a.id] = keptD20(msg) === 20
  }
  async function rollDamage(a: Srd5eAttack) {
    const crit = !!critReady.value[a.id]
    const formula = attackDamage(a)
    if (!formula) return
    const type = a.damageType ? ` (${a.damageType})` : ''
    await send(formula, `${st(crit ? 'roll.critDamage' : 'roll.damage', { name: a.name })}${type}`)
    critReady.value[a.id] = false
  }
  return { attackBonus, attackIcon, attackDamage, rollAttack, rollDamage }
}
