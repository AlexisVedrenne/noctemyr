using Noctaris.Entities;

namespace Noctaris.Repositories.JournalRepo
{
    public interface IJournalRepository
    {
        Task<ICollection<JournalEntry>> FetchByCampaignAsync(Guid campaignId, bool publicOnly = false);
        Task<JournalEntry?> FetchByIdAsync(Guid id);
        Task<JournalEntry> CreateAsync(JournalEntry entry);
        Task<JournalEntry> UpdateAsync(JournalEntry entry);
        Task DeleteAsync(JournalEntry entry);
    }
}
