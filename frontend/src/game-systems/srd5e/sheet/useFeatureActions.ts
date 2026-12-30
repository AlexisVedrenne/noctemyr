import { computed } from 'vue'
import type { Ability } from '../data'
import { BARDIC_DIE, BREATH_DICE, DRAGON_DAMAGE, MARTIAL_ARTS_DIE, sneakDice } from '../progression'
import { abilityMod, armorOf, featuresOf, signed, usesOf } from '../rules'
import { useSrdTexts } from '../texts'
import type { Srd5eSheet } from '../types'
import { injectSheet, type Srd5eSheetContext } from './sheetContext'

/** What a feature or a trait does when its button is pressed. */
export interface FeatureAct {
  icon: string
  /** Text of the button on the sheet. */
  label: string
  heal?: boolean
  /** Rage: pressed while it lasts. */
  on?: boolean
  disabled: boolean
  run: () => Promise<unknown>
}

/** Goliath boons that roll a die. */
const GIANT_DICE: Record<string, (c: number) => string> = { fire: () => '1d10', frost: () => '1d6', storm: () => '1d8', stone: (c) => `1d12${c ? signed(c) : ''}` }

/**
 * Uses of the features, and those that act (Rage, Second Wind, Sneak Attack…).
 * `context`: given by the shortcuts, which run without the sheet.
 */
export function useFeatureActions(context: Srd5eSheetContext = injectSheet()) {
  const { s, st, canRoll, patch, send } = context
  const { nameOf } = useSrdTexts()

  const uses = (key: string) => usesOf(s.value, key)
  const used = (key: string) => Math.min(uses(key)?.max ?? 0, s.value.featureUses[key] ?? 0)
  const left = (key: string) => Math.max(0, (uses(key)?.max ?? 0) - used(key))
  function setUsed(key: string, n: number) {
    const max = uses(key)?.max ?? 0
    return patch({ featureUses: { ...s.value.featureUses, [key]: Math.max(0, Math.min(max, n)) } })
  }

  const mod = (a: Ability) => abilityMod(s.value, a)
  const heavy = computed(() => armorOf(s.value)?.category === 'heavy')
  const martialDie = computed(() => MARTIAL_ARTS_DIE(s.value.level))
  const dragonDamage = computed(() => (s.value.speciesOption ? DRAGON_DAMAGE[s.value.speciesOption] : null))

  /** Rage: a Bonus Action, not in Heavy armor; spends a use. */
  async function toggleRage() {
    if (s.value.raging) { await patch({ raging: false }); return }
    if (heavy.value || left('barbarian.rage') <= 0) return
    await patch({ raging: true, featureUses: { ...s.value.featureUses, 'barbarian.rage': used('barbarian.rage') + 1 } })
  }
  /** Healing features: roll, add the HP (up to the maximum), spend a use. */
  async function healWith(key: string, formula: string, extra: Partial<Record<keyof Srd5eSheet, unknown>> = {}, min = 0) {
    if (left(key) <= 0) return
    const msg = await send(formula, st('rollX.heal', { name: nameOf(key) }))
    if (msg?.diceTotal == null) return
    const gain = Math.max(min, msg.diceTotal)
    await patch({ pvCurrent: Math.min(s.value.pvMax, s.value.pvCurrent + gain), featureUses: { ...s.value.featureUses, [key]: used(key) + 1 }, ...extra })
  }
  /** Tireless: Temporary HP 1d8 + Wis (minimum 1); Temporary HP don't add up: the higher stays. */
  async function tireless(formula: string) {
    const key = 'ranger.tireless'
    if (left(key) <= 0) return
    const msg = await send(formula, st('rollX.temp', { name: nameOf(key) }))
    if (msg?.diceTotal == null) return
    await patch({ hpTemp: Math.max(s.value.hpTemp, msg.diceTotal), featureUses: { ...s.value.featureUses, [key]: used(key) + 1 } })
  }
  async function useAndRoll(key: string, formula: string) {
    if (uses(key) && left(key) <= 0) return
    const msg = await send(formula, nameOf(key) || key)
    if (msg && uses(key)) await setUsed(key, used(key) + 1)
  }

  /** By key of the feature or the trait: only what the character has. */
  const acts = computed<Record<string, FeatureAct>>(() => {
    const v = s.value
    const out: Record<string, FeatureAct> = {}
    const features = new Set(featuresOf(v).map((f) => f.key))
    const roll = (key: string, icon: string, dice: string, run: (dice: string) => Promise<unknown>, opts: { heal?: boolean; free?: boolean } = {}) => {
      out[key] = {
        icon, label: st('ft.roll', { dice }), heal: !!opts.heal, disabled: !canRoll.value || (!opts.free && left(key) <= 0), run: () => run(dice),
      }
    }
    if (features.has('barbarian.rage')) {
      out['barbarian.rage'] = {
        icon: 'mdi-fire', label: st(v.raging ? 'ft.rageEnd' : 'ft.rage'), on: v.raging,
        disabled: !v.raging && (heavy.value || left('barbarian.rage') <= 0), run: toggleRage,
      }
    }
    if (features.has('fighter.secondWind')) roll('fighter.secondWind', 'mdi-heart-plus', `1d10+${v.level}`, (d) => healWith('fighter.secondWind', d), { heal: true })
    if (features.has('monk.uncannyMetabolism')) {
      const key = 'monk.uncannyMetabolism'
      roll(key, 'mdi-heart-plus', `1d${martialDie.value}+${v.level}`,
        (d) => healWith(key, d, { featureUses: { ...s.value.featureUses, 'monk.monksFocus': 0, [key]: used(key) + 1 } }), { heal: true })
    }
    if (features.has('monk.wholenessOfBody')) roll('monk.wholenessOfBody', 'mdi-heart-plus', `1d${martialDie.value}${signed(mod('wis'))}`, (d) => healWith('monk.wholenessOfBody', d, {}, 1), { heal: true })
    if (features.has('ranger.tireless')) roll('ranger.tireless', 'mdi-shield-plus', `1d8${signed(Math.max(1, mod('wis')))}`, tireless)
    // Dice only, no use spent.
    const plain = (key: string) => (d: string) => send(d, nameOf(key) || key)
    if (features.has('rogue.sneakAttack')) roll('rogue.sneakAttack', 'mdi-dice-multiple', `${sneakDice(v.level)}d6`, plain('rogue.sneakAttack'), { free: true })
    if (features.has('bard.bardicInspiration')) roll('bard.bardicInspiration', 'mdi-music', `1d${BARDIC_DIE(v.level)}`, plain('bard.bardicInspiration'), { free: true })
    if (features.has('warlock.darkOnesOwnLuck')) roll('warlock.darkOnesOwnLuck', 'mdi-clover', '1d10', (d) => useAndRoll('warlock.darkOnesOwnLuck', d))

    const breath = 'trait.dragonborn.breathWeapon'
    if (v.speciesKey === 'dragonborn' && dragonDamage.value) roll(breath, 'mdi-fire', `${BREATH_DICE(v.level)}d10`, (d) => useAndRoll(breath, d))
    const boon = v.speciesKey === 'goliath' && v.speciesOption ? GIANT_DICE[v.speciesOption] : undefined
    if (boon) roll('trait.goliath.giantAncestry', 'mdi-dice-multiple', boon(mod('con')), (d) => useAndRoll('trait.goliath.giantAncestry', d))
    return out
  })

  return { uses, used, left, setUsed, mod, heavy, martialDie, dragonDamage, acts, nameOf }
}
