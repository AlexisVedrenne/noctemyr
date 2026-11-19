using Noctaris.DTOs.Encounter;
using Noctaris.DTOs.Map;

namespace Noctaris.Services.Encounter
{
    public interface IEncounterService
    {
        Task<IEnumerable<EncounterTemplateDto>> GetByCampaignAsync(Guid campaignId, Guid requestingUserId);
        Task<EncounterTemplateDto> CreateAsync(Guid campaignId, Guid requestingUserId, CreateEncounterTemplateDto dto);
        Task<EncounterTemplateDto> UpdateAsync(Guid campaignId, Guid templateId, Guid requestingUserId, CreateEncounterTemplateDto dto);
        Task DeleteAsync(Guid campaignId, Guid templateId, Guid requestingUserId);
        Task<IEnumerable<TokenDto>> SpawnAsync(Guid campaignId, Guid templateId, Guid requestingUserId, SpawnEncounterDto dto, string clientId);
    }
}
