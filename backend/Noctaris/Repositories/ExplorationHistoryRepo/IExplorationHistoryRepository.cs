using Noctaris.Entities;

namespace Noctaris.Repositories.ExplorationHistoryRepo
{
    public interface IExplorationHistoryRepository
    {
        Task<ExplorationHistory?> FetchByCharacterAndStageAsync(Guid characterId, Guid mapStageId);
        Task<ExplorationHistory> CreateAsync(ExplorationHistory exploration);
        Task UpdateAsync(ExplorationHistory exploration);
        Task DeleteAsync(ExplorationHistory exploration);
        Task DeleteByStageAsync(Guid mapStageId);
    }
}
