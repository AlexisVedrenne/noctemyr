import { computed } from 'vue'
import { keptD20 } from 'src/utils/chatRoll'
import type { Ability } from '../data'
import { saveAdvantage, saveBonus, spellAbility, testDisadvantage } from '../rules'
import {
  attackWith, castWays, dcWith, projectiles, sheetSpells, spellDamage, spellHealing, wayLevel, type CastWay, type SheetSpell,
} from '../spellcasting'
import { spellOf } from '../spells'
import { useSpellTexts } from '../texts'
import type { Srd5eSheet } from '../types'
import { injectSheet, type Srd5eSheetContext } from './sheetContext'

/**
 * Casting: what it costs (slot, Pact Magic, use), Concentration, then the rolls of the spell.
 * `context`: given by the shortcuts, which run without the sheet.
 */
export function useSpellActions(context: Srd5eSheetContext = injectSheet()) {
  const { s, st, canRoll, patch, send, say, rollD20 } = context
  const spells = computed(() => sheetSpells(s.value))
  // The texts are heavy: not for a character without spells.
  const { spellsReady, spellName, spellText } = useSpellTexts(() => spells.value.length > 0 || !!spellAbility(s.value))

  const classAbility = computed(() => spellAbility(s.value))
  /** Ability a spell is cast with: the class's, or the one of the trait / feat that gives it. */
  function abilityOf(sp: SheetSpell): Ability {
    if (sp.prepared && classAbility.value) return classAbility.value
    return sp.granted[0]?.ability ?? classAbility.value ?? 'cha'
  }
  const signedN = (n: number) => (n >= 0 ? `+${n}` : `${n}`)
  const typeName = (t: string) => (t === 'chosen' ? st('sp.typeChosen') : st(`opt.damage.${t}`))

  /** A one-line summary of what the spell rolls (attack or save, damage, healing). */
  function summary(sp: SheetSpell, level = sp.m.l, withSlot = sp.m.l > 0): string {
    const m = sp.m
    const a = abilityOf(sp)
    const parts: string[] = []
    if (m.a) parts.push(st('sp.sumAttack', { n: signedN(attackWith(s.value, a)) }))
    if (m.sv) parts.push(st('sp.sumSave', { ability: st(`abbr.${m.sv}`), dc: dcWith(s.value, a) }))
    const dmg = spellDamage(s.value, sp.key, m, level, a)
    const n = projectiles(s.value, m, level)
    if (dmg) parts.push(`${dmg.dice}${dmg.type ? ` ${typeName(dmg.type)}` : ''}${n > 1 ? ` ${st('sp.times', { n })}` : ''}`)
    const heal = spellHealing(s.value, m, level, a, withSlot)
    if (heal) parts.push(st('sp.sumHeal', { dice: heal }))
    if (m.th) parts.push(st('sp.sumTemp', { dice: m.th }))
    return parts.join(' · ')
  }

  const waysOf = (sp: SheetSpell) => castWays(s.value, sp.key, sp.prepared, sp.granted)
  /** Place of the way offered first: without a slot, then the lowest slot. */
  function firstWay(ways: CastWay[]): number {
    const free = ways.findIndex((w) => w.kind === 'free' || w.kind === 'cantrip')
    return free >= 0 ? free : Math.max(0, ways.findIndex((w) => w.kind === 'slot' || w.kind === 'pact'))
  }
  function wayLabel(w: CastWay): string {
    switch (w.kind) {
      case 'cantrip': return st('sp.wayCantrip')
      case 'slot': return st('sp.waySlot', { n: w.level, left: w.left })
      case 'pact': return st('sp.wayPact', { n: w.level, left: w.left })
      case 'ritual': return st('sp.wayRitual')
      case 'free': return w.recharge === 'will' ? st('sp.wayWill') : st(w.recharge === 'short' ? 'sp.wayShort' : 'sp.wayLong', { left: w.left })
      default: return ''
    }
  }
  /** What casting it that way rolls. */
  const wayPreview = (sp: SheetSpell, w: CastWay) => summary(sp, wayLevel(sp.m, w), w.kind === 'slot' || w.kind === 'pact')
  /** Name of the spell whose Concentration ends if this one is cast ("" = none). */
  const replacedBy = (sp: SheetSpell) =>
    (sp.m.k && s.value.concentration && s.value.concentration.key !== sp.key ? spellName(s.value.concentration.key) : '')

  /** Spend what the way costs, set Concentration, then roll what the spell rolls. `spent`: called once the cost is paid. */
  async function castSpell(sp: SheetSpell, way: CastWay, smiteCrit = false, spent?: () => void) {
    const level = wayLevel(sp.m, way)
    const fields: Partial<Record<keyof Srd5eSheet, unknown>> = {}
    if (way.kind === 'slot') { const used = [...s.value.spellSlotsUsed]; used[level - 1] = (used[level - 1] ?? 0) + 1; fields.spellSlotsUsed = used }
    if (way.kind === 'pact') fields.pactSlotsUsed = s.value.pactSlotsUsed + 1
    if (way.kind === 'free' && way.recharge !== 'will') fields.featureUses = { ...s.value.featureUses, [way.id]: (s.value.featureUses[way.id] ?? 0) + 1 }
    if (sp.m.k) { fields.concentration = { key: sp.key, level }; fields.concentrationDc = 0 }
    if (Object.keys(fields).length) await patch(fields)
    spent?.()
    await rollSpell(sp, level, way.kind === 'ritual', way.kind === 'slot' || way.kind === 'pact', smiteCrit)
  }

  async function rollSpell(sp: SheetSpell, level: number, ritual: boolean, withSlot: boolean, smiteCrit: boolean) {
    const m = sp.m
    const name = spellName(sp.key)
    const a = abilityOf(sp)
    const save = m.sv ? ` — ${st('sp.saveInfo', { ability: st(`abilities.${m.sv}`), dc: dcWith(s.value, a) })}` : ''
    const head = m.l === 0 ? st('sp.castCantrip', { name }) : ritual ? st('sp.castRitual', { name }) : st('sp.castMsg', { name, n: level })
    await say(head + save)
    if (!canRoll.value) return
    const n = projectiles(s.value, m, level)
    const type = (t: string | null) => (t ? ` (${typeName(t)})` : '')
    if (m.a) {
      for (let i = 0; i < n; i++) {
        const suffix = n > 1 ? ` (${i + 1}/${n})` : ''
        const msg = await rollD20(undefined, attackWith(s.value, a), st('sp.attackRoll', { name }) + suffix)
        if (!msg || !m.d || m.x) continue
        const crit = keptD20(msg) === 20
        const dmg = spellDamage(s.value, sp.key, m, level, a, crit)
        if (dmg) await send(dmg.dice, st(crit ? 'sp.critDamage' : 'sp.damage', { name }) + suffix + type(dmg.type))
      }
    } else if (m.d && !m.x) {
      const dmg = spellDamage(s.value, sp.key, m, level, a, smiteCrit)
      if (dmg) await send(dmg.dice, st(smiteCrit ? 'sp.critDamage' : 'sp.damage', { name }) + (n > 1 ? ` ${st('sp.times', { n })}` : '') + type(dmg.type))
    }
    const heal = spellHealing(s.value, m, level, a, withSlot)
    if (heal) await send(heal, st('sp.healing', { name }))
    if (m.th) {
      const msg = await send(m.th, st('sp.tempHp', { name }))
      if (msg?.diceTotal != null) await patch({ hpTemp: Math.max(s.value.hpTemp, msg.diceTotal) })
    }
  }

  /** Damage dealt again (a concentration spell each turn) or on a later hit (Hunter's Mark, Hex). */
  async function rollAgain(key: string, level: number) {
    const sp = spells.value.find((x) => x.key === key)
    const m = spellOf(key)
    if (!m || !canRoll.value) return
    const a = sp ? abilityOf(sp) : classAbility.value ?? 'cha'
    const name = spellName(key)
    if (m.a && !m.x) {
      const msg = await rollD20(undefined, attackWith(s.value, a), st('sp.attackRoll', { name }))
      if (!msg) return
      const crit = keptD20(msg) === 20
      const dmg = spellDamage(s.value, key, m, level, a, crit)
      if (dmg) await send(dmg.dice, st(crit ? 'sp.critDamage' : 'sp.damage', { name }) + (dmg.type ? ` (${typeName(dmg.type)})` : ''))
      return
    }
    const dmg = spellDamage(s.value, key, m, level, a)
    if (dmg) await send(dmg.dice, st('sp.damage', { name }) + (dmg.type ? ` (${typeName(dmg.type)})` : ''))
  }
  const canRollAgain = (key: string) => !!spellOf(key)?.d

  /** Constitution save after damage: a failure ends the Concentration. */
  async function rollConcentration(e: MouseEvent | KeyboardEvent | undefined) {
    const { concentrationDc: dc, concentration } = s.value
    if (!dc || !concentration) return
    const msg = await rollD20(e, saveBonus(s.value, 'con'), st('sp.concSave', { name: spellName(concentration.key), dc }), testDisadvantage(s.value, 'con'), saveAdvantage(s.value, 'con'))
    if (msg?.diceTotal == null) return
    if (msg.diceTotal >= dc) await patch({ concentrationDc: 0 })
    else await patch({ concentration: null, concentrationDc: 0 })
  }

  return {
    spells, spellsReady, spellName, spellText, classAbility, summary, waysOf, firstWay, wayLabel, wayPreview, replacedBy,
    castSpell, rollAgain, canRollAgain, rollConcentration,
  }
}
