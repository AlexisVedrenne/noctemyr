export interface StageLite {
  id?: string;
  name: string;
  width: number;
  height: number;
  level: number;
  mediaFileId?: string;
  // Optional extended config to pass into dialogs when available
  globalLightEnabled?: boolean;
  globalLightIntensity?: number;
  globalLightColor?: string;
  globalLightAngle?: number;
  ambientColor?: string;
  ambientBrightness?: number;
  ambientSaturation?: number;
  ambientVolume?: number;
  // Fog of War
  fogEnabled?: boolean;
  fogExplorationEnabled?: boolean;
  fogUnexploredOpacity?: number;
  fogExploredOpacity?: number;
  fogColorHex?: string;
  fogResolution?: number;
}
