using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.Entities;
using Noctaris.Exceptions;

namespace Noctaris.Services.Access
{
    /// <summary>
    /// Single source of truth for "can this user see / run this campaign".
    /// Member = any CampaignUserRole on the campaign, or owner of its world.
    /// Game master = GameMaster role, or owner of its world.
    /// </summary>
    public interface ICampaignAccessService
    {
        Task<bool> IsMemberAsync(Guid campaignId, Guid userId);
        Task<bool> IsGameMasterAsync(Guid campaignId, Guid userId);
        Task<Guid?> GetCampaignIdForStageAsync(Guid stageId);

        /// <summary>Throws 403 unless the user is a member. Returns whether they are game master.</summary>
        Task<bool> EnsureMemberAsync(Guid campaignId, Guid userId);
        Task EnsureGameMasterAsync(Guid campaignId, Guid userId);

        /// <summary>Resolves the stage's campaign, throws 404/403 as needed. Returns (campaignId, isGameMaster).</summary>
        Task<(Guid CampaignId, bool IsGameMaster)> EnsureStageMemberAsync(Guid stageId, Guid userId);
        Task<Guid> EnsureStageGameMasterAsync(Guid stageId, Guid userId);
    }

    public class CampaignAccessService : ICampaignAccessService
    {
        private readonly NoctarisContext _context;

        public CampaignAccessService(NoctarisContext context)
        {
            _context = context;
        }

        public async Task<bool> IsMemberAsync(Guid campaignId, Guid userId)
        {
            return await _context.CampaignRoles.AnyAsync(r => r.CampaignId == campaignId && r.UserId == userId)
                || await IsWorldOwnerAsync(campaignId, userId);
        }

        public async Task<bool> IsGameMasterAsync(Guid campaignId, Guid userId)
        {
            return await _context.CampaignRoles.AnyAsync(r =>
                       r.CampaignId == campaignId && r.UserId == userId && r.Name == CampaignRole.GameMaster)
                || await IsWorldOwnerAsync(campaignId, userId);
        }

        public async Task<Guid?> GetCampaignIdForStageAsync(Guid stageId)
        {
            return await _context.MapStages
                .Where(s => s.Id == stageId)
                .Select(s => (Guid?)s.Map.Campaign.Id)
                .SingleOrDefaultAsync();
        }

        public async Task<bool> EnsureMemberAsync(Guid campaignId, Guid userId)
        {
            if (await IsGameMasterAsync(campaignId, userId)) return true;
            if (await IsMemberAsync(campaignId, userId)) return false;
            throw new AppException("Accès refusé à cette campagne.", 403);
        }

        public async Task EnsureGameMasterAsync(Guid campaignId, Guid userId)
        {
            if (!await IsGameMasterAsync(campaignId, userId))
                throw new AppException("Action réservée au MJ de la campagne.", 403);
        }

        public async Task<(Guid CampaignId, bool IsGameMaster)> EnsureStageMemberAsync(Guid stageId, Guid userId)
        {
            var campaignId = await GetCampaignIdForStageAsync(stageId)
                ?? throw new AppException("Scène introuvable.", 404);
            var isGm = await EnsureMemberAsync(campaignId, userId);
            return (campaignId, isGm);
        }

        public async Task<Guid> EnsureStageGameMasterAsync(Guid stageId, Guid userId)
        {
            var campaignId = await GetCampaignIdForStageAsync(stageId)
                ?? throw new AppException("Scène introuvable.", 404);
            await EnsureGameMasterAsync(campaignId, userId);
            return campaignId;
        }

        private Task<bool> IsWorldOwnerAsync(Guid campaignId, Guid userId)
        {
            return _context.Campaigns.AnyAsync(c => c.Id == campaignId && c.World.Owner.Id == userId);
        }
    }
}
