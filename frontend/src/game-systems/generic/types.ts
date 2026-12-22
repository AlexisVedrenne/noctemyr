/**
 * Generic system: settings of the campaign (named stats in groups, gauges, defense, dice) and
 * the sheet of a character. Same limits as the server (GenericGameSystem.cs), which has the last
 * word: these parsers only read leniently what may be stored.
 */

export type RollMode = 'add' | 'under'

export interface GenericStat { id: string; name: string; default: number }
/** How a group turns a value into the bonus added to the die (die + value mode). */
export type Modifier = 'value' | 'dnd' | 'half' | 'none'
export const MODIFIERS: readonly Modifier[] = ['value', 'dnd', 'half', 'none']

export interface GenericGroup { id: string; name: string; modifier: Modifier; stats: GenericStat[] }
/** A maximum from the settings: base + the stat × factor (rounded down); no stat = typed on each sheet. */
export interface MaxFormula { statId: string | null; factor: number }
/** `max` = the base (or the starting maximum without a stat). */
export interface GenericGauge extends MaxFormula { id: string; name: string; color: string; max: number }

export interface GenericConfig {
  rollMode: RollMode
  dieCount: number
  dieSides: number
  groups: GenericGroup[]
  hp: MaxFormula & { base: number }
  gauges: GenericGauge[]
  defense: { enabled: boolean; name: string }
  initiative: { dieSides: number; statId: string | null }
}

/** A line of this character only, shown in a group of the settings (groupId), else under "Other lines". */
export interface GenericExtra { id: string; name: string; value: number; groupId: string | null }
export interface GenericAbility { id: string; name: string; description: string; roll: string }

export interface GenericSheet {
  values: Record<string, number>
  extras: GenericExtra[]
  pvMax: number
  pvCurrent: number
  /** The character's own adjustment of a maximum from a formula (level, item…). */
  pvBonus: number
  gauges: Record<string, { current: number; max: number; bonus: number }>
  defense: number
  abilities: GenericAbility[]
}

export const LIMITS = { groups: 6, stats: 60, gauges: 4, extras: 30, abilities: 50, name: 40, gaugeName: 24, abilityName: 60, description: 2000 } as const
export const VALUE_MIN = -999
export const VALUE_MAX = 9999
export const ADD_DICE = [2, 3, 4, 6, 8, 10, 12, 20, 100] as const
export const UNDER_DICE = [20, 100] as const
export const INITIATIVE_DICE = [4, 6, 8, 10, 12, 20, 100] as const
/** Same as the chat's dice: up to 100 dice of 2-1000 faces, then a modifier. */
export const ROLL_PATTERN = /^(\d{0,2})d(\d{1,4})([+-]\d{1,4})?$/i

const num = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : fallback)
const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback)
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {})
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

// Starting names, in the page language (same as GenericGameSystem.DefaultConfig, which uses the GM's).
const DEFAULT_NAMES = {
  fr: {
    attributes: 'Caractéristiques', skills: 'Compétences', defense: 'Défense',
    force: 'Force', agilite: 'Agilité', esprit: 'Esprit', presence: 'Présence',
    athletisme: 'Athlétisme', discretion: 'Discrétion', perception: 'Perception', persuasion: 'Persuasion',
  },
  en: {
    attributes: 'Attributes', skills: 'Skills', defense: 'Defense',
    force: 'Strength', agilite: 'Agility', esprit: 'Mind', presence: 'Presence',
    athletisme: 'Athletics', discretion: 'Stealth', perception: 'Perception', persuasion: 'Persuasion',
  },
}
const defaultNames = () => (typeof document !== 'undefined' && document.documentElement.lang === 'en' ? DEFAULT_NAMES.en : DEFAULT_NAMES.fr)

/** Settings given by the server to a new campaign (same as GenericGameSystem.DefaultConfig). */
export function defaultConfig(): GenericConfig {
  const n = defaultNames()
  const stat = (id: keyof typeof n): GenericStat => ({ id, name: n[id], default: 0 })
  return {
    rollMode: 'add', dieCount: 1, dieSides: 20,
    groups: [
      { id: 'attributes', name: n.attributes, modifier: 'value', stats: [stat('force'), stat('agilite'), stat('esprit'), stat('presence')] },
      { id: 'skills', name: n.skills, modifier: 'value', stats: [stat('athletisme'), stat('discretion'), stat('perception'), stat('persuasion')] },
    ],
    hp: { base: 10, statId: null, factor: 1 },
    gauges: [],
    defense: { enabled: true, name: n.defense },
    initiative: { dieSides: 20, statId: 'agilite' },
  }
}

const dec = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback)
const formula = (o: Record<string, unknown>): MaxFormula => ({ statId: typeof o.statId === 'string' ? o.statId : null, factor: dec(o.factor, 1) })

export function parseConfig(json: string | null | undefined): GenericConfig {
  if (!json) return defaultConfig()
  let raw: Record<string, unknown>
  try { raw = obj(JSON.parse(json)) } catch { return defaultConfig() }
  const rollMode: RollMode = raw.rollMode === 'under' ? 'under' : 'add'
  const def = obj(raw.defense)
  const ini = obj(raw.initiative)
  return {
    rollMode,
    dieCount: rollMode === 'under' ? 1 : clamp(num(raw.dieCount, 1), 1, 10),
    dieSides: num(raw.dieSides, rollMode === 'under' ? 100 : 20),
    groups: arr(raw.groups).map((g) => {
      const go = obj(g)
      return {
        id: str(go.id), name: str(go.name),
        modifier: MODIFIERS.includes(go.modifier as Modifier) ? (go.modifier as Modifier) : 'value',
        stats: arr(go.stats).map((s) => { const so = obj(s); return { id: str(so.id), name: str(so.name), default: num(so.default, 0) } }),
      }
    }),
    hp: { base: num(obj(raw.hp).base, 10), ...formula(obj(raw.hp)) },
    gauges: arr(raw.gauges).map((g) => { const go = obj(g); return { id: str(go.id), name: str(go.name), color: str(go.color, '#fdc800'), max: num(go.max, 10), ...formula(go) } }),
    defense: { enabled: def.enabled !== false, name: str(def.name) || defaultNames().defense },
    initiative: { dieSides: num(ini.dieSides, 20), statId: typeof ini.statId === 'string' ? ini.statId : null },
  }
}

export function parseSheet(json: string | null | undefined): GenericSheet {
  let raw: Record<string, unknown> = {}
  if (json) { try { raw = obj(JSON.parse(json)) } catch { raw = {} } }
  const values: Record<string, number> = {}
  for (const [k, v] of Object.entries(obj(raw.values))) if (typeof v === 'number') values[k] = v
  const gauges: GenericSheet['gauges'] = {}
  for (const [k, v] of Object.entries(obj(raw.gauges))) {
    const g = obj(v)
    const max = num(g.max, 10)
    gauges[k] = { max, current: clamp(num(g.current, max), 0, max), bonus: num(g.bonus, 0) }
  }
  const pvMax = Math.max(1, num(raw.pvMax, 10))
  return {
    values,
    extras: arr(raw.extras).map((e) => { const eo = obj(e); return { id: str(eo.id), name: str(eo.name), value: num(eo.value, 0), groupId: typeof eo.groupId === 'string' ? eo.groupId : null } }),
    pvMax,
    pvCurrent: clamp(num(raw.pvCurrent, pvMax), 0, pvMax),
    pvBonus: num(raw.pvBonus, 0),
    gauges,
    defense: num(raw.defense, 10),
    abilities: arr(raw.abilities).map((a) => { const ao = obj(a); return { id: str(ao.id), name: str(ao.name), description: str(ao.description), roll: str(ao.roll) } }),
  }
}

/** A stat's value on a sheet: the sheet's, else the stat's default. */
export function statValue(sheet: GenericSheet, stat: GenericStat): number {
  return sheet.values[stat.id] ?? stat.default
}

/**
 * A maximum from a formula (same as GenericGameSystem.DerivedMax): base + the stat (the sheet's
 * value, else its default) × factor, rounded down, + the character's adjustment; null without a stat.
 */
export function formulaMax(config: GenericConfig, sheet: GenericSheet, base: number, f: MaxFormula, adjust: number): number | null {
  if (!f.statId) return null
  const stat = config.groups.flatMap((g) => g.stats).find((s) => s.id === f.statId)
  if (!stat) return null
  return base + Math.floor(statValue(sheet, stat) * f.factor) + adjust
}

/** "10 + Constitution × 2" (× 1 left out); null without a stat. */
export function formulaText(config: GenericConfig, base: number, f: MaxFormula): string | null {
  const stat = f.statId ? config.groups.flatMap((g) => g.stats).find((s) => s.id === f.statId) : null
  if (!stat) return null
  const factor = f.factor === 1 ? '' : ` × ${String(f.factor).replace('.', ',')}`
  return `${base} + ${stat.name}${factor}`
}

export interface Meter { current: number; max: number; bonus: number; formula: string | null }

/** HP of a sheet: the maximum follows the settings' formula when it has one. */
export function hpOf(config: GenericConfig, sheet: GenericSheet): Meter {
  const derived = formulaMax(config, sheet, config.hp.base, config.hp, sheet.pvBonus)
  const max = derived === null ? sheet.pvMax : clamp(derived, 1, VALUE_MAX)
  return { current: clamp(sheet.pvCurrent, 0, max), max, bonus: sheet.pvBonus, formula: formulaText(config, config.hp.base, config.hp) }
}

/** A gauge on a sheet: the sheet's (full at the settings' maximum if none); a formula gives the maximum. */
export function gaugeOf(sheet: GenericSheet, gauge: GenericGauge, config?: GenericConfig): Meter {
  const own = sheet.gauges[gauge.id]
  const bonus = own?.bonus ?? 0
  const derived = config ? formulaMax(config, sheet, gauge.max, gauge, bonus) : null
  const max = derived === null ? (own?.max ?? gauge.max) : clamp(derived, 0, VALUE_MAX)
  return { current: clamp(own ? own.current : max, 0, max), max, bonus, formula: config ? formulaText(config, gauge.max, gauge) : null }
}

/** Bonus added to the die for a value (same as GenericGameSystem.Bonus): D&D = (v - 10) / 2 rounded down. */
export function bonusOf(modifier: Modifier, value: number): number {
  switch (modifier) {
    case 'dnd': return Math.floor((value - 10) / 2)
    case 'half': return Math.floor(value / 2)
    case 'none': return 0
    default: return value
  }
}

export const signed = (n: number) => (n >= 0 ? `+${n}` : `${n}`)

/**
 * Chat roll of a value. Die + value: "1d20+3" (the bonus given by the group's modifier). Under the
 * value: "1d100", and the label carries "·S:45" (the chat reads it: success when the total is 45 or less).
 */
export function rollFor(config: GenericConfig, value: number, label: string, modifier: Modifier = 'value'): string {
  if (config.rollMode === 'under') return `1d${config.dieSides} [${label}·S:${value}]`
  const bonus = bonusOf(modifier, value)
  const mod = bonus === 0 ? '' : signed(bonus)
  return `${config.dieCount}d${config.dieSides}${mod} [${label}]`
}

export function validRoll(roll: string): boolean {
  const m = ROLL_PATTERN.exec(roll.replace(/\s+/g, ''))
  if (!m) return false
  const count = m[1] ? Number(m[1]) : 1
  const sides = Number(m[2])
  return count >= 1 && count <= 100 && sides >= 2 && sides <= 1000
}

/** New id for a stat, a group, a gauge or a sheet line (lower case letters and digits, ≤ 24). */
export function newId(prefix: string): string {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`.slice(0, 24)
}
