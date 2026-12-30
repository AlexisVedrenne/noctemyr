using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.Entities;

namespace Noctaris.Repositories.SightRepo
{
    public sealed record StageSightSettings(Guid CampaignId, int GridSize, bool FogEnabled);

    public interface ISightRepository
    {
        Task<StageSightSettings?> FetchSettingsAsync(Guid stageId);
        Task<List<Wall>> FetchWallsAsync(Guid stageId);
        /// <summary>Tokens of a level with everything a screen shows, read again from the database; all of them when <paramref name="ids"/> is null.</summary>
        Task<List<Token>> FetchTokensAsync(Guid stageId, ICollection<Guid>? ids = null);
    }

    public class SightRepository : ISightRepository
    {
        private readonly NoctarisContext _context;

        public SightRepository(NoctarisContext context)
        {
            _context = context;
        }

        public Task<StageSightSettings?> FetchSettingsAsync(Guid stageId)
            => _context.MapStages.Where(s => s.Id == stageId)
                .Select(s => new StageSightSettings(s.Map.Campaign.Id, s.Map.GridSize, s.FogEnabled))
                .SingleOrDefaultAsync();

        public Task<List<Wall>> FetchWallsAsync(Guid stageId)
            => _context.Walls.AsNoTracking().Where(w => w.MapStageId == stageId).ToListAsync();

        public Task<List<Token>> FetchTokensAsync(Guid stageId, ICollection<Guid>? ids = null)
            => _context.Tokens.AsNoTrackingWithIdentityResolution()
                .Include(t => t.Character).ThenInclude(c => c.Owner)
                .Include(t => t.Character).ThenInclude(c => c.Type)
                .Include(t => t.Conditions).ThenInclude(tc => tc.ConditionDefinition)
                .Where(t => t.StageId == stageId && (ids == null || ids.Contains(t.Id)))
                .ToListAsync();
    }
}
