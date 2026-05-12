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
  animation: 'none' | 'torch' | 'pulse';
  isActive: boolean;
}
