export type VFXEffectType = string

export interface VFXPayload {
  type: VFXEffectType
  x: number
  y: number
  srcX?: number
  srcY?: number
}
