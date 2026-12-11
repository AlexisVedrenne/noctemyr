using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Repositories.CampaignInvitationRepo;
using Noctaris.Repositories.CampaignRepo;
using Noctaris.Services.Access;

namespace Noctaris.Services.CampaignInvite
{
    public class CampaignInvitationService : ICampaignInvitationService
    {
        private readonly ICampaignInvitationRepository _invitations;
        private readonly ICampaignRepository _campaigns;
        private readonly ICampaignAccessService _access;

        public CampaignInvitationService(ICampaignInvitationRepository invitations, ICampaignRepository campaigns, ICampaignAccessService access)
        {
            _invitations = invitations;
            _campaigns = campaigns;
            _access = access;
        }

        public async Task<string?> GetActiveTokenAsync(Guid campaignId, Guid userId)
        {
            await _access.EnsureGameMasterAsync(campaignId, userId);
            var existing = await _invitations.FetchActiveByCampaignAsync(campaignId);
            return existing?.Token;
        }

        public async Task<string> CreateLinkAsync(Guid campaignId, Guid userId)
        {
            await _access.EnsureGameMasterAsync(campaignId, userId);

            var invitation = new CampaignInvitation
            {
                Id = Guid.NewGuid(),
                CampaignId = campaignId,
                Token = Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(24))
                    .Replace("+", "-").Replace("/", "_").Replace("=", ""),
                CreatedById = userId,
                ExpiresAt = new DateTime(9999, 1, 1, 0, 0, 0, DateTimeKind.Utc),
            };
            await _invitations.ReplaceAsync(invitation);
            return invitation.Token;
        }

        public async Task<Noctaris.DTOs.World.CampaignInvitePreviewDto> PreviewAsync(string token, Guid userId)
        {
            var invitation = await _invitations.FetchActiveByTokenAsync(token)
                ?? throw new AppException("Lien d'invitation invalide.", 404);
            var campaign = await _campaigns.FetchWithWorldOwnerAsync(invitation.CampaignId)
                ?? throw new AppException("Lien d'invitation invalide.", 404);

            return new Noctaris.DTOs.World.CampaignInvitePreviewDto
            {
                CampaignId = campaign.Id,
                CampaignName = campaign.Name,
                WorldName = campaign.World?.Name,
                GmPseudo = campaign.World?.Owner?.Pseudo,
                // The drawn scenery only: the cover is a media file a non-member may not read.
                AmbianceKey = campaign.AmbianceKey,
                GameSystemKey = campaign.GameSystemKey,
                AlreadyMember = await _access.IsMemberAsync(campaign.Id, userId),
            };
        }

        public async Task<Guid> JoinAsync(string token, Guid userId)
        {
            var invitation = await _invitations.FetchActiveByTokenAsync(token)
                ?? throw new AppException("Lien d'invitation invalide.", 404);

            // Member = campaign role or world owner: both keep their current access.
            if (!await _access.IsMemberAsync(invitation.CampaignId, userId))
                await _campaigns.AddMemberAsync(invitation.CampaignId, userId, CampaignRole.Player);

            return invitation.CampaignId;
        }
    }
}
