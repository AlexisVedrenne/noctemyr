using Noctaris.DTOs.World;

namespace Noctaris.Services.Realtime
{
    // Journal entries.
    public partial interface IRealtimeNotifier
    {
        Task BroadcastJournalEntryCreated(string campaignId, JournalEntryDto entry, string originClientId);
        Task BroadcastJournalEntryUpdated(string campaignId, JournalEntryDto entry, string originClientId);
        Task BroadcastJournalEntryDeleted(string campaignId, string entryId, string originClientId);
    }
}
