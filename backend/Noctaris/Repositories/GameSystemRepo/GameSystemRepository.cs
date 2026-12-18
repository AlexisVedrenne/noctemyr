using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.Entities;

namespace Noctaris.Repositories.GameSystemRepo
{
    public class GameSystemRepository : IGameSystemRepository
    {
        private readonly NoctarisContext _context;

        public GameSystemRepository(NoctarisContext context)
        {
            _context = context;
        }

        public async Task<List<GameSystemDefinition>> FetchAllAsync(bool includeHidden)
        {
            var query = _context.GameSystemDefinitions.AsQueryable();
            if (!includeHidden)
                query = query.Where(g => g.IsVisible && !g.IsDeprecated);
            return await query.OrderBy(g => g.SortOrder).ToListAsync();
        }

        public async Task<GameSystemDefinition?> FetchByIdAsync(Guid id)
        {
            return await _context.GameSystemDefinitions.FindAsync(id);
        }

        public async Task UpdateAsync(GameSystemDefinition definition)
        {
            _context.GameSystemDefinitions.Update(definition);
            await _context.SaveChangesAsync();
        }

        public Task<GameSystemDefinition?> FetchByKeyAsync(string key) =>
            _context.GameSystemDefinitions.FirstOrDefaultAsync(g => g.Key == key);

        public async Task AddRangeAsync(IEnumerable<GameSystemDefinition> definitions)
        {
            _context.GameSystemDefinitions.AddRange(definitions);
            await _context.SaveChangesAsync();
        }

        public async Task UpdateOrderAsync(IReadOnlyList<Guid> orderedIds)
        {
            var defs = await _context.GameSystemDefinitions.ToListAsync();
            foreach (var def in defs)
            {
                def.SortOrder = orderedIds.ToList().IndexOf(def.Id);
                def.UpdatedAt = DateTime.UtcNow;
            }
            await _context.SaveChangesAsync();
        }
    }
}
