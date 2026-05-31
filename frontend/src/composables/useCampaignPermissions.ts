import { CampaignStore } from 'src/stores/campaign';

interface CampaignPermissions {
  playersCanMoveTokens: boolean;
  playersCanRollDice: boolean;
  playersCanEditCharacters: boolean;
}

const DEFAULTS: CampaignPermissions = {
  playersCanMoveTokens: true,
  playersCanRollDice: true,
  playersCanEditCharacters: false,
};

export function useCampaignPermissions() {
  const campaignStore = CampaignStore();

  function getPermissions(): CampaignPermissions {
    const s = campaignStore.currentCampaign?.settingsJson;
    if (!s) return { ...DEFAULTS };
    try {
      const parsed = JSON.parse(s)?.permissions ?? {};
      return { ...DEFAULTS, ...parsed };
    } catch {
      return { ...DEFAULTS };
    }
  }

  function canMoveTokens(): boolean { return getPermissions().playersCanMoveTokens; }
  function canRollDice(): boolean { return getPermissions().playersCanRollDice; }
  function canEditCharacters(): boolean { return getPermissions().playersCanEditCharacters; }

  return { canMoveTokens, canRollDice, canEditCharacters };
}
