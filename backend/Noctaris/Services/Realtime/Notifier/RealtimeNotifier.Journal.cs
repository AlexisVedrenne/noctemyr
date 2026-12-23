using Noctaris.DTOs.World;
using Noctaris.Hubs;

namespace Noctaris.Services.Realtime
{
    // Journal entries.
    public sealed partial class RealtimeNotifier
    {
        // Private entries are GM-only and must never reach player sockets.
        public Task BroadcastJournalEntryCreated(string campaignId, JournalEntryDto entry, string originClientId)
            => entry.IsPublic
                ? _hub.Clients.Group(HubGroups.Campaign(campaignId)).JournalEntryCreated(campaignId, entry, originClientId)
                : _hub.Clients.Group(HubGroups.CampaignGm(campaignId)).JournalEntryCreated(campaignId, entry, originClientId);

        public async Task BroadcastJournalEntryUpdated(string campaignId, JournalEntryDto entry, string originClientId)
        {
            if (entry.IsPublic)
            {
                await _hub.Clients.Group(HubGroups.Campaign(campaignId)).JournalEntryUpdated(campaignId, entry, originClientId);
                return;
            }
            await _hub.Clients.Group(HubGroups.CampaignGm(campaignId)).JournalEntryUpdated(campaignId, entry, originClientId);
            // The entry may have just switched from public to private: players drop it, with no content sent.
            await _hub.Clients.Group(HubGroups.CampaignPlayers(campaignId)).JournalEntryDeleted(campaignId, entry.Id.ToString(), originClientId);
        }

        public Task BroadcastJournalEntryDeleted(string campaignId, string entryId, string originClientId)
            => _hub.Clients.Group(HubGroups.Campaign(campaignId)).JournalEntryDeleted(campaignId, entryId, originClientId);
    }
}
