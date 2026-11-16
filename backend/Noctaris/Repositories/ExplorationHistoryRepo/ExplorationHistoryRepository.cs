using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.Entities;

namespace Noctaris.Repositories.ExplorationHistoryRepo
{
    public class ExplorationHistoryRepository : IExplorationHistoryRepository
    {
        private readonly NoctarisContext _context;

        public ExplorationHistoryRepository(NoctarisContext context)
        {
            _context = context;
        }

        public async Task<ExplorationHistory?> FetchByCharacterAndStageAsync(Guid characterId, Guid mapStageId)
        {
            return await _context.ExplorationHistories
                .OrderByDescending(e => e.UpdatedAt)
                .FirstOrDefaultAsync(e => e.CharacterId == characterId && e.MapStageId == mapStageId);
        }

        public async Task<ExplorationHistory> CreateAsync(ExplorationHistory exploration)
        {
            _context.ExplorationHistories.Add(exploration);
            await _context.SaveChangesAsync();
            return exploration;
        }

        public async Task UpdateAsync(ExplorationHistory exploration)
        {
            _context.ExplorationHistories.Update(exploration);
            await _context.SaveChangesAsync();
        }

        public async Task DeleteAsync(ExplorationHistory exploration)
        {
            _context.ExplorationHistories.Remove(exploration);
            await _context.SaveChangesAsync();
        }

        public async Task DeleteByStageAsync(Guid mapStageId)
        {
            var records = await _context.ExplorationHistories
                .Where(e => e.MapStageId == mapStageId)
                .ToListAsync();
            _context.ExplorationHistories.RemoveRange(records);
            await _context.SaveChangesAsync();
        }
    }
}
