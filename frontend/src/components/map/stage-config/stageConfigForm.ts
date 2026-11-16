import type { MapStageDto } from 'src/interfaces/api/map/mapStageDto';

export type StageConfigTab = 'general' | 'lights' | 'ambiance' | 'fog' | 'weather';
export type AudioSource = 'none' | 'file' | 'youtube';

/** Fields edited by the stage config dialog. */
export interface StageConfigForm {
  id: string;
  name: string;
  width: number;
  height: number;
  level: number;
  mediaFileId: string | undefined;
  // Lumière globale
  globalLightEnabled: boolean;
  globalLightIntensity: number;
  globalLightColor: string;
  globalLightAngle: number;
  // Ambiance
  ambientColor: string;
  ambientBrightness: number;
  ambientSaturation: number;
  ambientVolume: number;
  // Audio
  audioSource: AudioSource;
  ambientAudioFileId: string | undefined;
  ambientAudioYoutubeUrl: string | undefined;
  ambientAudioLoop: boolean;
  // Brouillard de guerre
  fogEnabled: boolean;
  fogExplorationEnabled: boolean;
  fogUnexploredOpacity: number;
  fogExploredOpacity: number;
  fogColorHex: string;
  fogResolution: number;
  // Météo
  weatherType: string;
  weatherIntensity: number;
  weatherSoundEnabled: boolean;
  weatherSoundVolume: number;
}

export function formFromStage(s: Partial<MapStageDto>): StageConfigForm {
  return {
    id: s.id ?? '',
    name: s.name ?? '',
    width: s.width ?? 0,
    height: s.height ?? 0,
    level: s.level ?? 0,
    mediaFileId: s.mediaFileId ?? undefined,
    globalLightEnabled: s.globalLightEnabled ?? false,
    globalLightIntensity: s.globalLightIntensity ?? 1,
    globalLightColor: s.globalLightColor ?? '#ffffff',
    globalLightAngle: s.globalLightAngle ?? 360,
    ambientColor: s.ambientColor ?? '#ffffff',
    ambientBrightness: s.ambientBrightness ?? 1,
    ambientSaturation: s.ambientSaturation ?? 1,
    ambientVolume: s.ambientVolume ?? 1,
    audioSource: s.ambientAudioFileId ? 'file' : s.ambientAudioYoutubeUrl ? 'youtube' : 'none',
    ambientAudioFileId: s.ambientAudioFileId ?? undefined,
    ambientAudioYoutubeUrl: s.ambientAudioYoutubeUrl ?? undefined,
    ambientAudioLoop: s.ambientAudioLoop ?? true,
    fogEnabled: s.fogEnabled ?? false,
    fogExplorationEnabled: s.fogExplorationEnabled ?? true,
    fogUnexploredOpacity: s.fogUnexploredOpacity ?? 0.95,
    fogExploredOpacity: s.fogExploredOpacity ?? 0.6,
    fogColorHex: s.fogColorHex ?? '#000000',
    fogResolution: s.fogResolution ?? 64,
    weatherType: s.weatherType ?? 'none',
    weatherIntensity: s.weatherIntensity ?? 0.5,
    weatherSoundEnabled: s.weatherSoundEnabled ?? true,
    weatherSoundVolume: s.weatherSoundVolume ?? 0.5,
  };
}

/**
 * Save payload. The server replaces every field of the stage, so it starts from the full
 * stage: settings not shown here (day/night cycle, spawn point, wind direction...) are kept
 * instead of being reset to their defaults.
 */
export function payloadFromForm(stage: Partial<MapStageDto>, f: StageConfigForm): Partial<MapStageDto> {
  return {
    ...stage,
    id: f.id,
    name: f.name,
    width: Number(f.width) || 0,
    height: Number(f.height) || 0,
    level: Number(f.level) || 0,
    mediaFileId: f.mediaFileId,
    globalLightEnabled: f.globalLightEnabled,
    globalLightIntensity: f.globalLightIntensity,
    globalLightColor: f.globalLightColor,
    globalLightAngle: f.globalLightAngle,
    ambientColor: f.ambientColor,
    ambientBrightness: f.ambientBrightness,
    ambientSaturation: f.ambientSaturation,
    ambientVolume: f.ambientVolume,
    ambientAudioFileId: f.audioSource === 'file' ? f.ambientAudioFileId : undefined,
    ambientAudioYoutubeUrl: f.audioSource === 'youtube' ? f.ambientAudioYoutubeUrl : undefined,
    ambientAudioLoop: f.ambientAudioLoop,
    weatherType: f.weatherType,
    weatherIntensity: f.weatherIntensity,
    weatherSoundEnabled: f.weatherSoundEnabled,
    weatherSoundVolume: f.weatherSoundVolume,
    fogEnabled: f.fogEnabled,
    fogExplorationEnabled: f.fogExplorationEnabled,
    fogUnexploredOpacity: f.fogUnexploredOpacity,
    fogExploredOpacity: f.fogExploredOpacity,
    fogColorHex: f.fogColorHex,
    fogResolution: f.fogResolution,
  };
}
