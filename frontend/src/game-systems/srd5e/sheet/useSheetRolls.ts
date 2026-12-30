import { computed } from 'vue'
import { keptD20 } from 'src/utils/chatRoll'
import { SKILLS, type Ability, type Skill } from '../data'
import {
  abilityMod, checkAdvantage, hitDiceLeft, initiativeAdvantage, saveAdvantage, saveBonus, signed, skillBonus, spellAttack, testDisadvantage,
} from '../rules'
import { injectSheet, type Srd5eSheetContext } from './sheetContext'

type RollEvent = MouseEvent | KeyboardEvent | undefined

/**
 * D20 Tests of the character, Hit Point Dice and Death Saving Throws.
 * `context`: given by the shortcuts, which run without the sheet.
 */
export function useSheetRolls(context: Srd5eSheetContext = injectSheet()) {
  const { s, st, cls, patch, send, announce, rollD20, abilityName } = context

  const rollCheck = (e: RollEvent, a: Ability) =>
    rollD20(e, abilityMod(s.value, a), st('roll.check', { ability: abilityName(a) }), testDisadvantage(s.value, a), checkAdvantage(s.value, a))
  const rollSave = (e: RollEvent, a: Ability) =>
    rollD20(e, saveBonus(s.value, a), st('roll.save', { ability: abilityName(a) }), testDisadvantage(s.value, a), saveAdvantage(s.value, a))
  const rollSkill = (e: RollEvent, k: Skill) =>
    rollD20(e, skillBonus(s.value, k), st('roll.skill', { skill: st(`skills.${k}`), ability: abilityName(SKILLS[k]) }), testDisadvantage(s.value, SKILLS[k], k), checkAdvantage(s.value, SKILLS[k], k))
  // The Exhaustion penalty is already in the stored initiative: roll it without taking it off twice. Initiative is a Dexterity check.
  const rollInitiative = (e: RollEvent) =>
    rollD20(e, s.value.initiative + 2 * s.value.exhaustion, st('roll.initiative'), testDisadvantage(s.value, 'dex'), initiativeAdvantage(s.value))
  const rollSpellAttack = (e: RollEvent) => rollD20(e, spellAttack(s.value) ?? 0, st('roll.spellAttack'))

  const hitDie = computed(() => {
    const con = abilityMod(s.value, 'con')
    return `1d${cls.value.hitDie}${con === 0 ? '' : signed(con)}`
  })
  const canSpendHitDie = computed(() => hitDiceLeft(s.value) > 0 && s.value.pvCurrent > 0)
  async function spendHitDie() {
    if (!canSpendHitDie.value) return
    const msg = await send(hitDie.value, st('roll.hitDie'))
    if (msg?.diceTotal == null) return
    // Each die: roll + Con modifier, at least 1 HP (Rules Glossary, "Short Rest").
    const healed = Math.max(1, msg.diceTotal)
    await patch({ pvCurrent: Math.min(s.value.pvMax, s.value.pvCurrent + healed), hitDiceSpent: s.value.hitDiceSpent + 1 })
  }

  const isDead = computed(() => s.value.deathFailures >= 3 || s.value.exhaustion >= 6)
  const isStable = computed(() => s.value.pvCurrent === 0 && s.value.deathSuccesses >= 3 && !isDead.value)
  /** Death Saving Throw: 10+ success, 1 = two failures, 20 = 1 HP back (Playing the Game, "Death Saving Throws"). */
  async function rollDeathSave(e: RollEvent) {
    const msg = await rollD20(e, 0, st('roll.death'))
    if (msg?.diceTotal == null) return
    const die = keptD20(msg)
    const v = s.value
    let text: string
    if (die === 20) {
      await patch({ pvCurrent: 1 })
      text = st('chat.deathNat20')
    } else {
      let successes = v.deathSuccesses
      let failures = v.deathFailures
      if (die === 1) failures = Math.min(3, failures + 2)
      else if (msg.diceTotal >= 10) successes = Math.min(3, successes + 1)
      else failures = Math.min(3, failures + 1)
      await patch({ deathSuccesses: successes, deathFailures: failures })
      text = failures >= 3 ? st('chat.deathDead')
        : successes >= 3 ? st('chat.deathStable')
        : die === 1 ? st('chat.deathNat1', { n: failures })
        : successes > v.deathSuccesses ? st('chat.deathSuccess', { n: successes })
        : st('chat.deathFailure', { n: failures })
    }
    await announce(text)
  }

  return {
    rollCheck, rollSave, rollSkill, rollInitiative, rollSpellAttack, hitDie, canSpendHitDie, spendHitDie, isDead, isStable, rollDeathSave,
  }
}
