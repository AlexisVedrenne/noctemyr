using Noctaris.DTOs.Map;
using Noctaris.Entities;

namespace Noctaris.Services.MapService
{
    public interface IMapService
    {
        Task<ICollection<MapDto>> FetchAllMapFromCampaign(Guid idCampaign);
        Task CreateMapAsync(MapDto map,string originClientId);
        Task DeleteMap(Guid id,string originClientId);
        Task CreateMapStage(MapStageDto stageDto, Guid idMap,string originClientId);
        Task DeleteMapStage(Guid idMapStage,string originClientId);
        Task SaveMapConfig(MapDto mapDto,string originClientId);
        Task SaveMapStageConfig(MapStageDto mapStageDto,string originClientId);
        Task<MapStageDto> ActivateStage(Guid stageId, string? originClientId);
        Task<StagePortalDto> CreatePortal(Guid stageId, StagePortalDto dto, string? originClientId);
        Task<StagePortalDto> UpdatePortal(Guid portalId, StagePortalDto dto, string? originClientId);
        Task DeletePortal(Guid portalId, string? originClientId);
        Task<TokenDto> TraversePortal(Guid portalId, Guid tokenId, string? originClientId);
        Task<ICollection<WallDto>> GetWalls(Guid stageId);
        Task<WallDto> CreateWall(Guid stageId, WallDto dto, string? originClientId);
        Task<WallDto> UpdateWall(Guid wallId, WallDto dto, string? originClientId);
        /// <summary>Player-safe door/window toggle: only IsDoorOpen changes, locked doors refuse.</summary>
        Task<WallDto> SetDoorOpenAsPlayer(Guid wallId, bool isOpen, string? originClientId);
        Task DeleteWall(Guid wallId, string? originClientId);
        Task<ICollection<LightSourceDto>> GetLightSources(Guid stageId);
        Task<LightSourceDto> CreateLightSource(Guid stageId, LightSourceDto dto, string? originClientId);
        Task<LightSourceDto> UpdateLightSource(Guid lightId, LightSourceDto dto, string? originClientId);
        Task DeleteLightSource(Guid lightId, string? originClientId);
        Task UpdateTimeOfDay(Guid stageId, float timeOfDay, string? originClientId);
        Task UpdateWeather(Guid stageId, string weatherType, float intensity, float? windAngle, string? originClientId);
    }
}
