using Noctaris.DTOs.World;

namespace Noctaris.Services.Journal
{
    public interface IJournalService
    {
        Task<ICollection<JournalEntryDto>> FetchByCampaignAsync(Guid campaignId, bool isMJ);
        Task<JournalEntryDto> CreateAsync(CreateJournalEntryDto dto, Guid authorId, string? originClientId);
        Task<JournalEntryDto> UpdateAsync(UpdateJournalEntryDto dto, string? originClientId);
        Task DeleteAsync(Guid id, string? originClientId);
    }
}
