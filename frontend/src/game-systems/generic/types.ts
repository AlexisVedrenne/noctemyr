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
export interface GenericGauge { id: string; name: string; color: string; max: number }

export interface GenericConfig {
  rollMode: RollMode
  dieCount: number
  dieSides: number
  groups: GenericGroup[]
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
  gauges: Record<string, { current: number; max: number }>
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

/** Settings given by the server to a new campaign (same as GenericGameSystem.DefaultConfig). */
export function defaultConfig(): GenericConfig {
  const stat = (id: string, name: string): GenericStat => ({ id, name, default: 0 })
  return {
    rollMode: 'add', dieCount: 1, dieSides: 20,
    groups: [
      { id: 'attributes', name: 'Caractéristiques', modifier: 'value', stats: [stat('force', 'Force'), stat('agilite', 'Agilité'), stat('esprit', 'Esprit'), stat('presence', 'Présence')] },
      { id: 'skills', name: 'Compétences', modifier: 'value', stats: [stat('athletisme', 'Athlétisme'), stat('discretion', 'Discrétion'), stat('perception', 'Perception'), stat('persuasion', 'Persuasion')] },
    ],
    gauges: [],
    defense: { enabled: true, name: 'Défense' },
    initiative: { dieSides: 20, statId: 'agilite' },
  }
}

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
    gauges: arr(raw.gauges).map((g) => { const go = obj(g); return { id: str(go.id), name: str(go.name), color: str(go.color, '#fdc800'), max: num(go.max, 10) } }),
    defense: { enabled: def.enabled !== false, name: str(def.name, 'Défense') || 'Défense' },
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
    gauges[k] = { max, current: clamp(num(g.current, max), 0, max) }
  }
  const pvMax = Math.max(1, num(raw.pvMax, 10))
  return {
    values,
    extras: arr(raw.extras).map((e) => { const eo = obj(e); return { id: str(eo.id), name: str(eo.name), value: num(eo.value, 0), groupId: typeof eo.groupId === 'string' ? eo.groupId : null } }),
    pvMax,
    pvCurrent: clamp(num(raw.pvCurrent, pvMax), 0, pvMax),
    gauges,
    defense: num(raw.defense, 10),
    abilities: arr(raw.abilities).map((a) => { const ao = obj(a); return { id: str(ao.id), name: str(ao.name), description: str(ao.description), roll: str(ao.roll) } }),
  }
}

/** A stat's value on a sheet: the sheet's, else the stat's default. */
export function statValue(sheet: GenericSheet, stat: GenericStat): number {
  return sheet.values[stat.id] ?? stat.default
}

/** A gauge on a sheet: the sheet's, else full at the settings' maximum. */
export function gaugeOf(sheet: GenericSheet, gauge: GenericGauge): { current: number; max: number } {
  return sheet.gauges[gauge.id] ?? { current: gauge.max, max: gauge.max }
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
