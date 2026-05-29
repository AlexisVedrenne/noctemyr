import type { VFXPayload } from '../vfxTypes'
import type { SpellKey, TechniqueKey } from './types'

export function attackVFX(
  hit: boolean, crit: boolean, nat1: boolean,
  tx: number, ty: number,
  sx?: number, sy?: number,
): VFXPayload[] {
  if (nat1 || !hit) return [{ type: 'miss', x: sx ?? tx, y: sy ?? ty }]
  if (crit)         return [{ type: 'crit', x: tx, y: ty }]
  return [{ type: 'hit', x: tx, y: ty }]
}

export function deathVFX(x: number, y: number): VFXPayload {
  return { type: 'death', x, y }
}

export function spellVFX(spell: SpellKey, tx: number, ty: number, sx?: number, sy?: number): VFXPayload[] {
  const src = sx !== undefined && sy !== undefined ? { srcX: sx, srcY: sy } : {}
  switch (spell) {
    case 'projectile_magique': return [{ type: 'projectile', x: tx, y: ty, ...src }]
    case 'givre':              return [{ type: 'frost',      x: tx, y: ty }]
    case 'eclair':             return [{ type: 'lightning',  x: tx, y: ty, ...src }]
    case 'soin':               return [{ type: 'heal',       x: tx, y: ty }]
    case 'bouclier':           return [{ type: 'shield',     x: tx, y: ty }]
    case 'lien_mystique':      return [{ type: 'shield',     x: tx, y: ty }]
    case 'explosion':          return [{ type: 'explosion',  x: tx, y: ty }]
    case 'tempete':            return [{ type: 'storm',      x: tx, y: ty }]
    case 'resurrection':       return [{ type: 'resurrection', x: tx, y: ty }]
    default:                   return [{ type: 'hit',        x: tx, y: ty }]
  }
}

export function techniqueVFX(tech: TechniqueKey, x: number, y: number): VFXPayload[] {
  switch (tech) {
    case 'frappe_puissante': return [{ type: 'power_strike', x, y }]
    case 'cri_de_guerre':    return [{ type: 'warcry',       x, y }]
    default:                 return []
  }
}
