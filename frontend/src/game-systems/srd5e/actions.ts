import type { SheetAction, UseSheetActions } from 'src/game-systems/core/sheetActions'
import { WEAPONS, ABILITIES, SKILL_KEYS, type Skill, type WeaponProperty } from './data'
import {
  abilityMod, modOf, saveBonus, signed, skillBonus, sneakWeapon, spellAbility, spellAttack, spellsBlocked, weaponAttack,
} from './rules'
import { sneakDice } from './progression'
import { createSheet, type Srd5eSheetContext } from './sheet/sheetContext'
import { doubledDice, entryId, useCreatureRolls } from './sheet/useCreatureRolls'
import { useAttackRolls } from './sheet/useAttackRolls'
import { useFeatureActions } from './sheet/useFeatureActions'
import { useSheetRolls } from './sheet/useSheetRolls'
import { useSpellActions } from './sheet/useSpellActions'
import { useWeaponRolls } from './sheet/useWeaponRolls'
import { useWeaponTexts } from './sheet/useWeaponTexts'
import { useCreatureTexts } from './texts'

/** What the shortcut bar can do: the rolls of the sheet, or those of the stat block of an SRD creature. */
export const useSheetActions: UseSheetActions = (props) => {
  const context = createSheet(props, () => {})
  const ofCharacter = useCharacterActions(context)
  const ofCreature = useCreatureActions(context)
  return () => (context.s.value.monster ? ofCreature() : ofCharacter())
}

function useCharacterActions(context: Srd5eSheetContext): () => SheetAction[] {
  const { s, st, canEdit, abilityName, critReady } = context
  const rolls = useSheetRolls(context)
  const weapons = useWeaponRolls(context)
  const { weaponLabel } = useWeaponTexts(context)
  const attacks = useAttackRolls(context)
  const features = useFeatureActions(context)
  const spells = useSpellActions(context)

  function weaponActions(): SheetAction[] {
    const group = st('weaponsTitle')
    const list: SheetAction[] = []
    for (const w of s.value.weapons) {
      const name = weaponLabel(w)
      const info = WEAPONS[w.key]
      const has = (p: WeaponProperty) => (info.props as readonly WeaponProperty[]).includes(p)
      const damage = (hand: 'one' | 'two' | 'offhand', label: string): SheetAction => ({
        key: `weapon.${w.id}.${hand}`, group, label: st(`quick.${label}`, { name }), icon: 'mdi-water', hint: weapons.weaponDamageText(w, hand),
        run: () => weapons.rollWeaponDamage(w, hand),
      })
      list.push({
        key: `weapon.${w.id}.hit`, group, label: st('quick.hit', { name }), icon: info.ranged ? 'mdi-bow-arrow' : 'mdi-sword',
        hint: signed(weaponAttack(s.value, w.key, w.magic)), run: (e) => weapons.rollWeaponAttack(e, w),
      }, damage('one', 'damage'))
      if ('versatile' in info && info.versatile) list.push(damage('two', 'two'))
      if (has('light')) list.push(damage('offhand', 'offhand'))
      if (sneakWeapon(s.value, w.key)) list.push({
        key: `weapon.${w.id}.sneak`, group, label: st('quick.sneak', { name }), icon: 'mdi-dice-multiple',
        hint: `${sneakDice(s.value.level) * (critReady.value[w.id] ? 2 : 1)}d6`, run: () => weapons.rollSneak(w),
      })
    }
    const unarmed = st('rollX.unarmed')
    list.push(
      { key: 'unarmed.hit', group, label: st('quick.hit', { name: unarmed }), icon: 'mdi-hand-back-right', hint: signed(weapons.unarmed.value.attack), run: (e) => weapons.rollUnarmed(e) },
      { key: 'unarmed.damage', group, label: st('quick.damage', { name: unarmed }), icon: 'mdi-water', hint: weapons.unarmedDamageText.value, run: () => weapons.rollUnarmedDamage() },
    )
    for (const a of s.value.attacks) {
      const dice = attacks.attackDamage(a)
      list.push(
        { key: `attack.${a.id}.hit`, group: st('otherAttacks'), label: st('quick.hit', { name: a.name }), icon: attacks.attackIcon(a), hint: signed(attacks.attackBonus(a)), run: (e) => attacks.rollAttack(e, a) },
        { key: `attack.${a.id}.damage`, group: st('otherAttacks'), label: st('quick.damage', { name: a.name }), icon: 'mdi-water', hint: dice ?? a.damage, disabled: !dice, run: () => attacks.rollDamage(a) },
      )
    }
    return list
  }

  /** One click casts the first way offered by the sheet: without a slot, then the lowest slot. */
  function spellActions(): SheetAction[] {
    const blocked = spellsBlocked(s.value)
    return spells.spells.value.map((sp) => {
      const ways = spells.waysOf(sp)
      const way = ways[spells.firstWay(ways)]
      const ends = spells.replacedBy(sp)
      return {
        key: `spell.${sp.key}`, group: st('tabs.spells'), label: spells.spellsReady.value ? spells.spellName(sp.key) : '', icon: 'mdi-auto-fix',
        hint: way ? [spells.wayLabel(way), spells.wayPreview(sp, way), ends && st('sp.replaces', { name: ends })].filter(Boolean).join(' · ') : '',
        disabled: !canEdit.value || !way || !!blocked,
        run: async () => { if (way) await spells.castSpell(sp, way) },
      }
    })
  }

  function featureActions(): SheetAction[] {
    return Object.entries(features.acts.value).map(([key, act]) => ({
      key: `feature.${key}`, group: st('tabs.features'), label: features.nameOf(key), icon: act.icon, hint: act.label,
      disabled: !canEdit.value || act.disabled, run: act.run,
    }))
  }

  function otherActions(): SheetAction[] {
    const v = s.value
    const group = st('quick.other')
    const held = v.concentration
    const list: SheetAction[] = [
      { key: 'initiative', group, label: st('initiative'), icon: 'mdi-run-fast', hint: signed(v.initiative), run: (e) => rolls.rollInitiative(e) },
      { key: 'hitDie', group, label: st('roll.hitDie'), icon: 'mdi-heart-plus', hint: rolls.hitDie.value, disabled: !canEdit.value || !rolls.canSpendHitDie.value, run: () => rolls.spendHitDie() },
      {
        key: 'deathSave', group, label: st('quick.death'), icon: 'mdi-skull', hint: '1d20',
        disabled: !canEdit.value || v.pvCurrent > 0 || rolls.isDead.value || rolls.isStable.value, run: (e) => rolls.rollDeathSave(e),
      },
    ]
    if (spells.spells.value.length) list.push(
      {
        key: 'concentration.save', group, label: st('quick.concentration'), icon: 'mdi-head-snowflake-outline',
        hint: held && v.concentrationDc ? st('sp.concRoll', { dc: v.concentrationDc }) : '', disabled: !canEdit.value || !held || !v.concentrationDc,
        run: (e) => spells.rollConcentration(e),
      },
      {
        key: 'concentration.again', group, label: st('quick.again'), icon: 'mdi-dice-multiple', hint: held ? spells.spellName(held.key) : '',
        disabled: !held || !spells.canRollAgain(held.key), run: async () => { if (held) await spells.rollAgain(held.key, held.level) },
      },
    )
    if (spellAbility(v)) list.push({
      key: 'spellAttack', group, label: st('spellAttack'), icon: 'mdi-auto-fix', hint: signed(spellAttack(v) ?? 0), disabled: !!spellsBlocked(v), run: (e) => rolls.rollSpellAttack(e),
    })
    return list
  }

  return () => [
    ...weaponActions(),
    ...spellActions(),
    ...featureActions(),
    ...otherActions(),
    ...ABILITIES.map((a): SheetAction => ({
      key: `check.${a}`, group: st('tabs.main'), label: abilityName(a), icon: 'mdi-dice-d20-outline', hint: signed(abilityMod(s.value, a)), run: (e) => rolls.rollCheck(e, a),
    })),
    ...ABILITIES.map((a): SheetAction => ({
      key: `save.${a}`, group: st('quick.saves'), label: st('quick.save', { name: abilityName(a) }), icon: 'mdi-shield-outline', hint: signed(saveBonus(s.value, a)), run: (e) => rolls.rollSave(e, a),
    })),
    ...SKILL_KEYS.map((k): SheetAction => ({
      key: `skill.${k}`, group: st('skillsTitle'), label: st(`skills.${k}`), icon: 'mdi-dice-d20-outline', hint: signed(skillBonus(s.value, k)), run: (e) => rolls.rollSkill(e, k),
    })),
  ]
}

function useCreatureActions(context: Srd5eSheetContext): () => SheetAction[] {
  const { s, st, canEdit, patch, send, rollD20, critReady } = context
  const { creatureText } = useCreatureTexts(() => !!s.value.monster)
  const rolls = useCreatureRolls({
    creature: () => s.value.monster ?? '', sheet: () => s.value, canEdit: () => canEdit.value, crit: () => critReady.value, patch, send, rollD20,
  })

  /** Attacks, damage and Recharge of the stat block, in its order. */
  function entryActions(): SheetAction[] {
    const creature = s.value.monster ?? ''
    const list: SheetAction[] = []
    creatureText(creature)?.x.forEach((section, si) => section.e.forEach(([entry], ei) => {
      const m = rolls.meta.value?.x[si]?.e[ei]
      if (!m) return
      const id = `creature.${creature}.${entryId(si, ei)}`
      const name = rolls.clean(entry)
      const group = st(`cr.sec.${rolls.meta.value!.x[si]!.k}`) || section.t
      const crit = !!critReady.value[entryId(si, ei)]
      const used = m.r != null && !!rolls.spent(`rc:${entryId(si, ei)}`)
      if (m.a != null) list.push({ key: `${id}.hit`, group, label: st('quick.hit', { name }), icon: 'mdi-sword', hint: signed(m.a), disabled: used, run: (e) => rolls.attack(e, si, ei, m, entry) })
      m.d?.forEach(([dice, type], di) => list.push({
        key: `${id}.damage${di}`, group, label: st('quick.damage', { name }), icon: 'mdi-water', hint: `${crit ? doubledDice(dice) : dice} ${rolls.typeName(type)}`,
        run: () => rolls.onHitDamage(si, ei, di, dice, type, entry),
      }))
      m.f?.forEach(([dice, type], di) => list.push({
        key: `${id}.save${di}`, group, label: st('quick.saveDamage', { name }), icon: 'mdi-water', hint: `${dice} ${rolls.typeName(type)}`,
        run: () => rolls.onSaveDamage(si, ei, dice, type, entry),
      }))
      if (m.r) list.push({ key: `${id}.recharge`, group, label: st('quick.recharge', { name }), icon: 'mdi-refresh', hint: st('cr.recharge', { n: m.r }), disabled: !used, run: () => rolls.rechargeRoll(si, ei, m, entry) })
    }))
    return list
  }

  return () => {
    const meta = rolls.meta.value
    if (!meta) return []
    return [
      ...entryActions(),
      { key: 'initiative', group: st('quick.other'), label: st('initiative'), icon: 'mdi-run-fast', hint: signed(meta.i), run: (e) => rolls.rollInitiative(e) },
      ...ABILITIES.map((a, i): SheetAction => ({
        key: `check.${a}`, group: st('tabs.main'), label: st(`abilities.${a}`), icon: 'mdi-dice-d20-outline', hint: signed(modOf(meta.ab[i]!)), run: (e) => rolls.rollCheck(e, a, i),
      })),
      ...ABILITIES.map((a, i): SheetAction => ({
        key: `save.${a}`, group: st('quick.saves'), label: st('quick.save', { name: st(`abilities.${a}`) }), icon: 'mdi-shield-outline', hint: signed(meta.sv[i]!), run: (e) => rolls.rollSave(e, a, i),
      })),
      ...(Object.entries(meta.sk ?? {}) as [Skill, number][]).map(([k, bonus]): SheetAction => ({
        key: `skill.${k}`, group: st('skillsTitle'), label: st(`skills.${k}`), icon: 'mdi-dice-d20-outline', hint: signed(bonus), run: (e) => rolls.rollSkill(e, k, bonus),
      })),
    ]
  }
}
