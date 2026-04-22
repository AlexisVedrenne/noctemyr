using Noctaris.DTOs.Exploration;

namespace Noctaris.Services.ExplorationHistoryService
{
    public interface IExplorationHistoryService
    {
        Task<ExplorationHistoryDto?> FetchAsync(Guid characterId, Guid mapStageId);
        Task<ExplorationHistoryDto> UpsertAsync(ExplorationHistoryDto dto);
        Task<ExplorationHistoryDto> UpdateAsync(ExplorationHistoryDto dto);
        Task DeleteAsync(Guid characterId, Guid mapStageId);
        Task ResetByStageAsync(Guid mapStageId);
    }
}
