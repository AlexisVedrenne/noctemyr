import { computed } from 'vue'
import { keptD20 } from 'src/utils/chatRoll'
import { WEAPONS } from '../data'
import {
  armorUntrained, critMin, damageFormula, unarmedStrike, weaponAttack, weaponDamage, weaponDisadvantage, type DamageHand,
} from '../rules'
import { sneakDice } from '../progression'
import type { Srd5eWeapon } from '../types'
import { injectSheet } from './sheetContext'
import { useWeaponTexts } from './useWeaponTexts'

/** Attack and damage rolls of the weapons and of the Unarmed Strike; a Critical Hit doubles the next damage dice. */
export function useWeaponRolls() {
  const { s, st, target, send, announce, rollD20, critReady } = injectSheet()
  const { weaponLabel } = useWeaponTexts()

  const critAt = computed(() => critMin(s.value))
  const critLabel = (label: string) => (critAt.value < 20 ? st('rollX.critOn', { label, n: critAt.value }) : label)
  /** Sneak Attack: its dice, rolled apart (once per turn, Finesse or Ranged weapon); doubled on a Critical Hit. */
  async function rollSneak(w: Srd5eWeapon) {
    const n = sneakDice(s.value.level) * (critReady[w.id] ? 2 : 1)
    await send(`${n}d6`, st('rollX.sneak', { name: weaponLabel(w) }))
  }
  /** Unarmed Strike (always proficient): 1 + Str Bludgeoning, or the Martial Arts die. */
  const unarmed = computed(() => unarmedStrike(s.value))
  async function rollUnarmed(e: MouseEvent) {
    const msg = await rollD20(e, unarmed.value.attack, critLabel(st('rollX.unarmed')), armorUntrained(s.value) && ['str', 'dex'].includes(unarmed.value.ability) ? ['armor'] : [])
    if (msg) critReady.unarmed = (keptD20(msg) ?? 0) >= critAt.value
  }
  async function rollUnarmedDamage() {
    const u = unarmed.value
    const crit = !!critReady.unarmed
    critReady.unarmed = false
    const type = st('damageTypes.bludgeoning')
    if (!u.dice) {
      await announce(st('roll.flatDamage', { name: st('rollX.unarmed'), n: Math.max(0, 1 + u.modifier), type }))
      return
    }
    await send(damageFormula(u.dice, u.modifier, crit)!, `${st(crit ? 'roll.critDamage' : 'roll.damage', { name: st('rollX.unarmed') })} (${type})`)
  }
  const unarmedDamageText = computed(() => (unarmed.value.dice ? damageFormula(unarmed.value.dice, unarmed.value.modifier, !!critReady.unarmed)! : `${Math.max(0, 1 + unarmed.value.modifier)}`))
  async function rollWeaponAttack(e: MouseEvent, w: Srd5eWeapon) {
    const name = weaponLabel(w)
    const t = target.value
    const label = t ? st('roll.attackOn', { name, target: t.name, ac: t.defense ?? '?' }) : st('roll.attack', { name })
    const msg = await rollD20(e, weaponAttack(s.value, w.key, w.magic), critLabel(label), weaponDisadvantage(s.value, w.key))
    if (msg) critReady[w.id] = (keptD20(msg) ?? 0) >= critAt.value
  }
  /** Damage of a weapon: one hand, two hands (Versatile), or the extra attack of a Light weapon. Critical: dice doubled. */
  async function rollWeaponDamage(w: Srd5eWeapon, hand: DamageHand) {
    const crit = !!critReady[w.id]
    const { dice, modifier } = weaponDamage(s.value, w.key, w.magic, hand)
    const name = weaponLabel(w)
    const type = st(`damageTypes.${WEAPONS[w.key].type}`)
    const formula = damageFormula(dice, modifier, crit)
    critReady[w.id] = false
    if (!formula) {
      // No die (Blowgun): a fixed number, said in the chat.
      await announce(st('roll.flatDamage', { name, n: Math.max(0, Number(dice) + modifier), type }))
      return
    }
    const key = hand === 'offhand' ? 'roll.offhandDamage' : crit ? 'roll.critDamage' : 'roll.damage'
    await send(formula, `${st(key, { name })} (${type})`)
  }
  const weaponDamageText = (w: Srd5eWeapon, hand: DamageHand) => {
    const { dice, modifier } = weaponDamage(s.value, w.key, w.magic, hand)
    return damageFormula(dice, modifier, !!critReady[w.id] && hand !== 'offhand') ?? `${Math.max(0, Number(dice) + modifier)}`
  }
  return {
    rollWeaponAttack, rollWeaponDamage, weaponDamageText, rollSneak, unarmed, rollUnarmed, rollUnarmedDamage, unarmedDamageText,
  }
}
