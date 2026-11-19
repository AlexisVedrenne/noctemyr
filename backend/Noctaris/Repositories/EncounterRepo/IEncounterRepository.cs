using Noctaris.Entities;

namespace Noctaris.Repositories.EncounterRepo
{
    public interface IEncounterRepository
    {
        Task<IEnumerable<EncounterTemplate>> FetchByCampaignIdAsync(Guid campaignId);
        Task<EncounterTemplate?> FetchByIdAsync(Guid id);
        Task<EncounterTemplate> CreateAsync(EncounterTemplate template);
        Task<EncounterTemplate> UpdateAsync(EncounterTemplate template, ICollection<EncounterTemplateEntry> newEntries);
        Task DeleteAsync(Guid id);
    }
}
