import type { LightAnimation } from 'src/pixi/lightAnimations';

export interface LightSourceDto {
  id: string;
  mapStageId: string;
  positionX: number;
  positionY: number;
  label?: string;
  colorHex: string;
  rangeMeters: number;
  attenuationMeters: number;
  intensity: number;
  animation: LightAnimation;
  /** 0..1, 0.5 = normal (0 = paused). */
  animationSpeed?: number;
  /** 0..1, 0.5 = normal (0 = still). */
  animationIntensity?: number;
  isActive: boolean;
}
