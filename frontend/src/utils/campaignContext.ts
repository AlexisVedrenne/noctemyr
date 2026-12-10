import { CampaignStore } from 'src/stores/campaign';
import { CharacterStore } from 'src/stores/character';

/**
 * Campaign where an action on a character happens, as the server's `?campaignId=` parameter.
 * A shared character takes part in several campaigns: its sheet, inventory and settings depend on
 * the one being played. It is the open campaign when the character is in its list; otherwise
 * nothing is sent and the server uses the character's origin campaign (character page, ...).
 */
export function campaignParams(characterId: string): { campaignId: string } | undefined {
  const campaignId = CampaignStore().currentCampaignId;
  if (!campaignId) return undefined;
  const inCampaign = CharacterStore().currentCharacters.some((c) => String(c.id) === String(characterId));
  return inCampaign ? { campaignId } : undefined;
}
