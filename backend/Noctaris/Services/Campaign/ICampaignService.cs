using Noctaris.DTOs.World;
using System.Text.Json;
using System.Threading.Tasks;

namespace Noctaris.Services.CampaignService
{
    public interface ICampaignService
    {
        Task<CampaignDto> FetchCampaignById(Guid id, Guid userId);
        Task<Guid> CreateCampaign(CampaignDto worldDto, Guid userId, bool english = false);
        Task<Object> FetchAllByIdUser(Guid id);
        Task UpdateCampaign(CampaignDto worldDto, Guid userId);
        Task DeleteCampaign(Guid id, Guid userId);
        Task AddPlayerByPseudo(Guid campaignId, string pseudo, Guid currentUserId, string? role);
        Task AddPlayer(Guid campaignId, Guid playerId, Guid currentUserId, string? role);
        Task RemovePlayer(Guid campaignId, Guid playerId, Guid currentUserId);
        Task UpdatePlayerRole(Guid campaignId, Guid playerId, Guid currentUserId, string role);
        Task UpdatePlayerProfile(Guid campaignId, Guid playerId, Guid currentUserId, string? color, string? pronouns);
        Task<string> GetMyRole(Guid campaignId, Guid userId);
        Task<ICollection<CampaignPlayerDto>> FetchAllPlayerInCampaign(Guid campaignId, Guid userId);
        Task UpdateCampaignStatus(Guid id, string status, Guid userId, string originClientId);
        Task UpdateCampaignAmbiance(Guid id, string? ambianceKey, Guid userId);
        Task<string> UpdateGameSystemConfig(Guid id, string configJson, Guid userId, string originClientId);
        Task UpdateSettings(Guid id, CampaignSettingsDto dto, Guid userId, string originClientId);
    }
}
