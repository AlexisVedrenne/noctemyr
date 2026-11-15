using Noctaris.DTOs.World;

namespace Noctaris.Services.Journal
{
    public interface IJournalService
    {
        Task<ICollection<JournalEntryDto>> FetchByCampaignAsync(Guid campaignId, Guid userId);
        Task<JournalEntryDto> CreateAsync(CreateJournalEntryDto dto, Guid authorId, string? originClientId);
        Task<JournalEntryDto> UpdateAsync(UpdateJournalEntryDto dto, Guid userId, string? originClientId);
        Task DeleteAsync(Guid id, Guid userId, string? originClientId);
    }
}
