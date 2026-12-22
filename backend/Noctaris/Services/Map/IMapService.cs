using Noctaris.DTOs.Map;
using Noctaris.Entities;

namespace Noctaris.Services.MapService
{
    public interface IMapService
    {
        Task<ICollection<MapDto>> FetchAllMapFromCampaign(Guid idCampaign);
        /// <summary>Creates the map with its level 0; returns the new map id.</summary>
        Task<Guid> CreateMapAsync(MapDto map,string originClientId);
        Task DeleteMap(Guid id,string originClientId);
        Task CreateMapStage(MapStageDto stageDto, Guid idMap,string originClientId);
        Task DeleteMapStage(Guid idMapStage,string originClientId);
        Task SaveMapConfig(MapDto mapDto,string originClientId);
        Task SaveMapStageConfig(MapStageDto mapStageDto,string originClientId);
        Task<MapStageDto> ActivateStage(Guid stageId, string? originClientId);
        Task<MapStageDto> FetchStage(Guid stageId);
        Task UpdateTimeOfDay(Guid stageId, float timeOfDay, string? originClientId);
        Task UpdateWeather(Guid stageId, string weatherType, float intensity, float? windAngle, string? originClientId,
            float? cloudDensity = null, float? cloudSpeed = null);
    }
}
