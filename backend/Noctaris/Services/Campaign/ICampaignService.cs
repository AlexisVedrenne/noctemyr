using Noctaris.DTOs.User;
using Noctaris.DTOs.World;
using System.Threading.Tasks;

namespace Noctaris.Services.CampaignService
{
    public interface ICampaignService
    {
        Task<CampaignDto> FetchCampaignById(Guid id);
        Task<Guid> CreateCampaign(CampaignDto worldDto, Guid userId);
        Task<Object> FetchAllByIdUser(Guid id);
        Task UpdateCampaign(CampaignDto worldDto, Guid userId);
        Task DeleteCampaign(Guid id, Guid userId);
        Task AddPlayer(Guid id, Guid userId, Guid currentUser);
        Task RemovePlayer(Guid id, Guid userId, Guid currentUser);
        Task<ICollection<OwnerDto>> FetchAllPlayerInCampaign(Guid campaingId);
        Task UpdateCampaignStatus(Guid id, string status, Guid userId, string originClientId);
    }
}
