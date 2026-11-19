using Noctaris.Entities;

namespace Noctaris.Repositories.CampaignInvitationRepo
{
    public interface ICampaignInvitationRepository
    {
        /// <summary>The campaign's current (non-revoked) invitation link, if any.</summary>
        Task<CampaignInvitation?> FetchActiveByCampaignAsync(Guid campaignId);
        Task<CampaignInvitation?> FetchActiveByTokenAsync(string token);

        /// <summary>Revokes the campaign's current link (if any) and stores <paramref name="invitation"/>, in one save.</summary>
        Task ReplaceAsync(CampaignInvitation invitation);
    }
}
