import { computed } from 'vue'
import { keptD20 } from 'src/utils/chatRoll'
import { SKILLS, type Ability, type Skill } from '../data'
import { creatureOf, type EntryMeta } from '../creatures'
import { modOf } from '../rules'
import { useSystemI18n } from '../../core/useSystemI18n'
import type { Srd5eSheet } from '../types'
import type { Srd5eSheetContext } from './sheetContext'

type RollEvent = MouseEvent | KeyboardEvent | undefined
interface Options {
  creature: () => string
  /** Null in the preview of the catalog: nothing to roll or spend. */
  sheet: () => Srd5eSheet | null
  canEdit: () => boolean
  patch: Srd5eSheetContext['patch'] | undefined
  send: Srd5eSheetContext['send'] | undefined
  rollD20: Srd5eSheetContext['rollD20'] | undefined
  /** Entries whose last attack was a Critical Hit. */
  crit: () => Record<string, boolean>
}

/** Place of an entry in the stat block: section, entry. */
export const entryId = (si: number, ei: number) => `${si}.${ei}`
export const doubledDice = (dice: string) => dice.replace(/^(\d+)d(\d+)/, (_m, n: string, d: string) => `${Number(n) * 2}d${d}`)
const clean = (n: string) => n.replace(/\.\s*$/, '')

/** Rolls of a stat block (the sheet of an SRD creature, and its shortcuts), and the uses they spend. */
export function useCreatureRolls({ creature, sheet, canEdit, patch, send, rollD20, crit }: Options) {
  const { st } = useSystemI18n('srd5e')
  const meta = computed(() => creatureOf(creature()))
  const typeName = (t: string) => st(`opt.damage.${t}`)

  const rollCheck = (e: RollEvent, a: Ability, i: number) => rollD20?.(e, modOf(meta.value!.ab[i]!), st('roll.check', { ability: st(`abilities.${a}`) }))
  const rollSave = (e: RollEvent, a: Ability, i: number) => rollD20?.(e, meta.value!.sv[i]!, st('roll.save', { ability: st(`abilities.${a}`) }))
  const rollSkill = (e: RollEvent, k: Skill, bonus: number) =>
    rollD20?.(e, bonus, st('roll.skill', { skill: st(`skills.${k}`), ability: st(`abilities.${SKILLS[k]}`) }))
  const rollInitiative = (e: RollEvent) => rollD20?.(e, meta.value!.i, st('roll.initiative'))

  // ── Uses: Recharge, per day, Legendary Resistance / Actions ──
  const spent = (k: string) => sheet()?.featureUses[k] ?? 0
  async function setUse(k: string, n: number) {
    if (!patch || !sheet() || !canEdit()) return
    const next = { ...sheet()!.featureUses }
    if (n > 0) next[k] = n; else delete next[k]
    await patch({ featureUses: next })
  }
  /** An entry with a Recharge is spent when it is used (its attack or its damage). */
  function spendUse(si: number, ei: number, m: EntryMeta) {
    if (m.r != null && !spent(`rc:${entryId(si, ei)}`)) void setUse(`rc:${entryId(si, ei)}`, 1)
  }
  async function rechargeRoll(si: number, ei: number, m: EntryMeta, entry: string) {
    const msg = await send?.('1d6', st('cr.rechargeRoll', { name: clean(entry), n: m.r }))
    if (msg?.diceTotal != null && msg.diceTotal >= (m.r ?? 7)) await setUse(`rc:${entryId(si, ei)}`, 0)
  }

  // ── Entries ──
  const entryMeta = (si: number, ei: number) => meta.value?.x[si]?.e[ei] ?? null
  async function attack(e: RollEvent, si: number, ei: number, m: EntryMeta, entry: string) {
    spendUse(si, ei, m)
    const msg = await rollD20?.(e, m.a!, st('cr.attackRoll', { name: clean(entry) }))
    if (msg) crit()[entryId(si, ei)] = keptD20(msg) === 20
  }
  async function damage(si: number, ei: number, dice: string, type: string, entry: string, save?: [Ability, number], half?: boolean) {
    const isCrit = !save && !!crit()[entryId(si, ei)]
    const extra = save ? ` — ${st(half ? 'cr.saveHalf' : 'cr.saveInfo', { ability: st(`abbr.${save[0]}`), dc: save[1] })}` : ''
    await send?.(isCrit ? doubledDice(dice) : dice, `${st(isCrit ? 'roll.critDamage' : 'roll.damage', { name: clean(entry) })} (${typeName(type)})${extra}`)
  }
  /** Damage of a hit; the last damage button of an attack ends its critical. */
  async function onHitDamage(si: number, ei: number, di: number, dice: string, type: string, entry: string) {
    const m = entryMeta(si, ei)
    spendUse(si, ei, m ?? {})
    await damage(si, ei, dice, type, entry)
    if (di === (m?.d?.length ?? 1) - 1) crit()[entryId(si, ei)] = false
  }
  /** Damage of a saving throw it imposes (the entry's Recharge is spent). */
  async function onSaveDamage(si: number, ei: number, dice: string, type: string, entry: string) {
    const m = entryMeta(si, ei)
    if (!m) return
    if (m.r != null) await setUse(`rc:${entryId(si, ei)}`, 1)
    await damage(si, ei, dice, type, entry, m.sv, !!m.h)
  }

  return {
    meta, typeName, clean, rollCheck, rollSave, rollSkill, rollInitiative, spent, setUse, rechargeRoll, attack, onHitDamage, onSaveDamage,
  }
}
