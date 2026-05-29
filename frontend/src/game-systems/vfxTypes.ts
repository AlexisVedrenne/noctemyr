export type VFXEffectType =
  | 'hit' | 'crit' | 'miss' | 'death' | 'heal'
  | 'shield' | 'warcry' | 'power_strike'
  | 'projectile' | 'frost' | 'lightning'
  | 'explosion' | 'storm' | 'resurrection'

export interface VFXPayload {
  type: VFXEffectType
  x: number
  y: number
  srcX?: number
  srcY?: number
}
