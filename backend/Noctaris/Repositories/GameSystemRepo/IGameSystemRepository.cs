using Noctaris.Entities;

namespace Noctaris.Repositories.GameSystemRepo
{
    public interface IGameSystemRepository
    {
        /// <summary>Definitions ordered by SortOrder; hidden and deprecated ones only when includeHidden.</summary>
        Task<List<GameSystemDefinition>> FetchAllAsync(bool includeHidden);
        Task<GameSystemDefinition?> FetchByIdAsync(Guid id);
        Task UpdateAsync(GameSystemDefinition definition);
    }
}
