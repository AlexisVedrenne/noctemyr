using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.Entities;

namespace Noctaris.Repositories.CampaignInvitationRepo
{
    public class CampaignInvitationRepository : ICampaignInvitationRepository
    {
        private readonly NoctarisContext _context;

        public CampaignInvitationRepository(NoctarisContext context)
        {
            _context = context;
        }

        public async Task<CampaignInvitation?> FetchActiveByCampaignAsync(Guid campaignId)
        {
            return await _context.CampaignInvitations
                .FirstOrDefaultAsync(i => i.CampaignId == campaignId && !i.IsRevoked);
        }

        public async Task<CampaignInvitation?> FetchActiveByTokenAsync(string token)
        {
            return await _context.CampaignInvitations
                .FirstOrDefaultAsync(i => i.Token == token && !i.IsRevoked);
        }

        public async Task ReplaceAsync(CampaignInvitation invitation)
        {
            var existing = await FetchActiveByCampaignAsync(invitation.CampaignId);
            if (existing != null)
                existing.IsRevoked = true;

            _context.CampaignInvitations.Add(invitation);
            await _context.SaveChangesAsync();
        }
    }
}
