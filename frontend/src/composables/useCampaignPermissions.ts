import { CampaignStore } from 'src/stores/campaign';
import { parseCampaignSettings } from 'src/interfaces/api/world/campaignSettings';

export function useCampaignPermissions() {
  const campaignStore = CampaignStore();

  function getPermissions() {
    return parseCampaignSettings(campaignStore.currentCampaign?.settingsJson).permissions;
  }

  function canMoveTokens(): boolean { return getPermissions().playersCanMoveTokens; }
  function canRollDice(): boolean { return getPermissions().playersCanRollDice; }
  function canEditCharacters(): boolean { return getPermissions().playersCanEditCharacters; }

  return { canMoveTokens, canRollDice, canEditCharacters };
}
