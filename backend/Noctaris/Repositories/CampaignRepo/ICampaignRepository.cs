using Noctaris.Entities;

namespace Noctaris.Repositories.CampaignRepo
{
    public interface ICampaignRepository
    {
        Task<Campaign?> FetchCampaignByIdAsync(Guid id);

        /// <summary>Campaign with its world and the world's owner only (invitation preview).</summary>
        Task<Campaign?> FetchWithWorldOwnerAsync(Guid id);
        Task<Guid> CreateCampaignAsync(Campaign world);
        Task<ICollection<Campaign>> FetchAllByIdUserAsync(Guid id);
        Task<ICollection<Campaign>> FetchAllSharedByIdUserAsync(Guid userId);
        Task UpdateCampaignAsync(Campaign world);
        Task DeleteCampaignAsync(Guid id);
        Task AddPlayerAsync(Campaign campaign, User player, CampaignRole role);
        /// <summary>Inserts a campaign role row (caller checks the user is not already a member).</summary>
        Task AddMemberAsync(Guid campaignId, Guid userId, CampaignRole role);
        Task RemovePlayerAsync(Guid campaignId, Guid userId);
        Task UpdatePlayerRoleAsync(Guid campaignId, Guid userId, CampaignRole role);
        Task UpdatePlayerProfileAsync(Guid campaignId, Guid userId, string? color, string? pronouns);
        Task<CampaignUserRole?> GetUserRoleAsync(Guid campaignId, Guid userId);
        Task<ICollection<CampaignUserRole>> FetchAllUserRolesInCampaign(Guid campaignId);
        Task UpdateStatusAsync(Guid id, CampaignStatus status);
        Task UpdateAmbianceAsync(Guid id, string? ambianceKey);
        Task UpdateGameSystemConfigAsync(Guid id, string config);
        Task UpdateSettingsAsync(Guid id, string settingsJson);
        /// <summary>Settings JSON only (no includes); null for an unknown campaign or unset settings.</summary>
        Task<string?> GetSettingsJsonAsync(Guid id);
        /// <summary>What it takes to read a sheet: game system, its settings, the campaign's settings (no includes).</summary>
        Task<(string? GameSystemKey, string? GameSystemConfig, string? SettingsJson)> GetSheetRulesAsync(Guid id);
        /// <summary>Stage shown to the players; null when the campaign has none left.</summary>
        Task SetActiveStageAsync(Guid campaignId, Guid? stageId);
        Task<bool> IsCampaignAccessibleAsync(Guid campaignId, Guid userId);
        Task<User?> GetWorldOwnerAsync(Guid campaignId);
    }
}
