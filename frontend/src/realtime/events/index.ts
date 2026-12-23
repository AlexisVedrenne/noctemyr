import { tokenEvents, type TokenHandlers } from './tokens';
import { characterEvents, type CharacterHandlers } from './characters';
import { mapPinEvents, type MapPinHandlers } from './mapPins';
import { mapObjectEvents, type MapObjectHandlers } from './mapObjects';
import { mapEvents, type MapHandlers } from './maps';
import { chatEvents, type ChatHandlers } from './chat';
import { campaignEvents, type CampaignHandlers } from './campaigns';
import { journalEvents, type JournalHandlers } from './journal';
import { combatEvents, type CombatHandlers } from './combat';
import { playlistEvents, type PlaylistHandlers } from './playlist';
import { liveEvents, type LiveHandlers } from './live';

/** Everything a component can listen to (`realtime.setHandlers`). One file per domain, as on the server. */
export type Handlers = TokenHandlers
  & CharacterHandlers
  & MapPinHandlers
  & MapObjectHandlers
  & MapHandlers
  & ChatHandlers
  & CampaignHandlers
  & JournalHandlers
  & CombatHandlers
  & PlaylistHandlers
  & LiveHandlers;

export const serverEvents = {
  ...tokenEvents,
  ...characterEvents,
  ...mapPinEvents,
  ...mapObjectEvents,
  ...mapEvents,
  ...chatEvents,
  ...campaignEvents,
  ...journalEvents,
  ...combatEvents,
  ...playlistEvents,
  ...liveEvents,
};
