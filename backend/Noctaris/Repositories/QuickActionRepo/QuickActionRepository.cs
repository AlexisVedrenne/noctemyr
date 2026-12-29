using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.Entities;

namespace Noctaris.Repositories.QuickActionRepo
{
    public interface IQuickActionRepository
    {
        /// <summary>Shortcuts of a user for a character in a campaign, in their order.</summary>
        Task<List<QuickAction>> FetchAsync(Guid userId, Guid characterId, Guid campaignId);
        /// <summary>Replaces the whole list, in one transaction.</summary>
        Task ReplaceAsync(Guid userId, Guid characterId, Guid campaignId, List<QuickAction> actions);
    }

    public class QuickActionRepository : IQuickActionRepository
    {
        private readonly NoctarisContext _context;

        public QuickActionRepository(NoctarisContext context)
        {
            _context = context;
        }

        private IQueryable<QuickAction> Of(Guid userId, Guid characterId, Guid campaignId)
            => _context.QuickActions.Where(q => q.UserId == userId && q.CharacterId == characterId && q.CampaignId == campaignId);

        public async Task<List<QuickAction>> FetchAsync(Guid userId, Guid characterId, Guid campaignId)
            => await Of(userId, characterId, campaignId).AsNoTracking().OrderBy(q => q.Position).ToListAsync();

        public async Task ReplaceAsync(Guid userId, Guid characterId, Guid campaignId, List<QuickAction> actions)
        {
            _context.QuickActions.RemoveRange(await Of(userId, characterId, campaignId).ToListAsync());
            _context.QuickActions.AddRange(actions);
            await _context.SaveChangesAsync();
        }
    }
}
