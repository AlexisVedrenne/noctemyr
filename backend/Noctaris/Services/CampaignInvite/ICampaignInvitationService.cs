namespace Noctaris.Services.CampaignInvite
{
    /// <summary>Campaign invitation links (a GM shares a link, a signed-in user joins as Player).</summary>
    public interface ICampaignInvitationService
    {
        /// <summary>The current link token, or null if none. GM only.</summary>
        Task<string?> GetActiveTokenAsync(Guid campaignId, Guid userId);

        /// <summary>Revokes the current link and creates a new one. GM only.</summary>
        Task<string> CreateLinkAsync(Guid campaignId, Guid userId);

        /// <summary>What the link leads to (campaign, world, GM), and whether the caller is already in it. 404 if invalid.</summary>
        Task<Noctaris.DTOs.World.CampaignInvitePreviewDto> PreviewAsync(string token, Guid userId);

        /// <summary>Adds the user as Player (no-op if already a member or world owner); returns the campaign id.</summary>
        Task<Guid> JoinAsync(string token, Guid userId);
    }
}
