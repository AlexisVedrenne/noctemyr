import { MapStore } from 'src/stores/map';
import { CampaignStore } from 'src/stores/campaign';
import notify from 'src/plugin/notify';
import { apiErrorMessage } from 'src/plugin/apiError';

type Preset = 'night' | 'sunrise' | 'day' | 'sunset';

const PRESETS: Record<Preset, Record<string, unknown>> = {
  night: {
    globalLightEnabled: true,
    globalLightIntensity: 0.15,
    globalLightColor: '#2a4a8a',
    globalLightAngle: 300,
    ambientColor: '#ffffff',
    ambientBrightness: 0.45,
    ambientSaturation: 0.8,
  },
  sunrise: {
    globalLightEnabled: true,
    globalLightIntensity: 0.55,
    globalLightColor: '#ff9040',
    globalLightAngle: 25,
    ambientColor: '#ffffff',
    ambientBrightness: 0.75,
    ambientSaturation: 1.2,
  },
  sunset: {
    globalLightEnabled: true,
    globalLightIntensity: 0.4,
    globalLightColor: '#e8501a',
    globalLightAngle: 195,
    ambientColor: '#ffffff',
    ambientBrightness: 0.65,
    ambientSaturation: 1.25,
  },
  day: {
    globalLightEnabled: true,
    globalLightIntensity: 1.0,
    globalLightColor: '#ffffff',
    globalLightAngle: 45,
    ambientColor: '#ffffff',
    ambientBrightness: 1.0,
    ambientSaturation: 1.0,
  },
};

export function useLightPresets() {
  const map = MapStore();
  const campaign = CampaignStore();

  async function applyPreset(mode: Preset) {
    const stage = map.currentStage;
    const campaignId = campaign.currentCampaignId;
    if (!stage?.id || !campaignId) return;
    const base = {
      id: stage.id,
      name: stage.name,
      width: stage.width,
      height: stage.height,
      level: stage.level,
      mediaFileId: stage.mediaFileId,
      globalLightEnabled: stage.globalLightEnabled ?? false,
      globalLightIntensity: stage.globalLightIntensity ?? 1,
      globalLightColor: stage.globalLightColor ?? '#ffffff',
      globalLightAngle: stage.globalLightAngle ?? 45,
      ambientColor: stage.ambientColor ?? '#ffffff',
      ambientBrightness: stage.ambientBrightness ?? 1,
      ambientSaturation: stage.ambientSaturation ?? 1,
      ambientVolume: stage.ambientVolume ?? 1,
    };
    try {
      await map.saveStageConfig({ ...base, ...PRESETS[mode] }, campaignId);
    } catch (e) {
      notify.errorNotify(apiErrorMessage(e));
    }
  }

  return { applyPreset };
}
