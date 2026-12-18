using Noctaris.Entities;

namespace Noctaris.Repositories.GameSystemRepo
{
    public interface IGameSystemRepository
    {
        /// <summary>Definitions ordered by SortOrder; hidden and deprecated ones only when includeHidden.</summary>
        Task<List<GameSystemDefinition>> FetchAllAsync(bool includeHidden);
        Task<GameSystemDefinition?> FetchByIdAsync(Guid id);
        Task UpdateAsync(GameSystemDefinition definition);
        Task<GameSystemDefinition?> FetchByKeyAsync(string key);
        /// <summary>Sets SortOrder = position in <paramref name="orderedIds"/> (all ids expected).</summary>
        Task UpdateOrderAsync(IReadOnlyList<Guid> orderedIds);
        /// <summary>Adds the definitions (one SaveChanges).</summary>
        Task AddRangeAsync(IEnumerable<GameSystemDefinition> definitions);
    }
}
