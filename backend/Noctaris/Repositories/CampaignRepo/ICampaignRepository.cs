using Noctaris.Entities;

namespace Noctaris.Repositories.CampaignRepo
{
    public interface ICampaignRepository
    {
        Task<Campaign?> FetchCampaignByIdAsync(Guid id);
        Task<Object?> FetchPlayerInCampaingnByIdAsync(Guid id);
        Task<Guid> CreateCampaignAsync(Campaign world);
        Task<ICollection<Campaign>> FetchAllByIdUserAsync(Guid id);
        Task<ICollection<Campaign>> FetchAllSharedByIdUserAsync(Guid userId);
        Task UpdateCampaignAsync(Campaign world);
        Task DeleteCampaignAsync(Guid id);
        Task AddPlayerAsync(Campaign campaign, User player);
        Task RemovePlayerAsync(Campaign campaign, User player);
        Task<ICollection<User>> FetchAllUserInCampaign(Guid campaignId);
        Task UpdateStatusAsync(Guid id, CampaignStatus status);
    }
}
