import type { ServerEvents } from './serverEvents';

/** Campaign settings and members. */
export interface CampaignHandlers {
  onCampaignStatusChanged?: (campaignId: string, status: string, originClientId: string) => void;
  onCampaignSettingsChanged?: (campaignId: string, settingsJson: string, originClientId: string) => void;
  /** Settings of the campaign's game system (generic: stats, gauges, dice) changed by the GM. */
  onGameSystemConfigChanged?: (campaignId: string, config: string, originClientId: string) => void;
  /** Members, roles, colours or pronouns changed: reload the player list. */
  onCampaignPlayersChanged?: (campaignId: string) => void;
  /** This user was removed from the campaign (the server closes the connection next). */
  onCampaignAccessRevoked?: (campaignId: string) => void;
  /** This user's role changed (the server closes the connection next; we reconnect at once). */
  onCampaignRoleChanged?: (campaignId: string) => void;
}

export const campaignEvents: ServerEvents<CampaignHandlers> = {
  CampaignStatusChanged: true,
  CampaignSettingsChanged: true,
  GameSystemConfigChanged: true,
  CampaignPlayersChanged: true,
  CampaignAccessRevoked: true,
  CampaignRoleChanged: true,
};
