using Noctaris.Entities;

namespace Noctaris.Repositories.MapRepo
{
    public interface IMapRepository
    {
        Task<ICollection<Map>> FetchAllMapFromCampaignAsync(Guid idCompaign);
        Task<Map> CreateMapAsync(Map map);
        Task DeleteMapAsync(Map map);
        Task<Map> FetchMapByIdAsync(Guid id);
        Task<MapStage> CreateMapStageAsync(MapStage stage);
        Task UpdateMapAsync(Map map);
        Task UpdateMapStageAsync(MapStage mapStage);
        Task<MapStage?> FetchMapStageByIdAsync(Guid id);
        Task DeleteMapStageAsync(MapStage stage);
        Task<MapStage?> FetchMapStageAsync(Guid id);
        Task<ICollection<StagePortal>> FetchPortalsByStageAsync(Guid stageId);
        Task<StagePortal?> FetchPortalByIdAsync(Guid id);
        Task<StagePortal> CreatePortalAsync(StagePortal portal);
        Task UpdatePortalAsync(StagePortal portal);
        Task DeletePortalAsync(StagePortal portal);
        Task<ICollection<Wall>> FetchWallsByStageAsync(Guid stageId);
        Task<Wall?> FetchWallByIdAsync(Guid id);
        Task<Wall> CreateWallAsync(Wall wall);
        Task UpdateWallAsync(Wall wall);
        Task DeleteWallAsync(Wall wall);
        Task<ICollection<Roof>> FetchRoofsByStageAsync(Guid stageId);
        Task<Roof?> FetchRoofByIdAsync(Guid id);
        Task<Roof> CreateRoofAsync(Roof roof);
        Task UpdateRoofAsync(Roof roof);
        Task DeleteRoofAsync(Roof roof);
        Task<ICollection<LightSource>> FetchLightSourcesByStageAsync(Guid stageId);
        /// <summary>Lights of every stage of a map (tracked: change them, then <see cref="SaveChangesAsync"/>).</summary>
        Task<ICollection<LightSource>> FetchLightSourcesByMapAsync(Guid mapId);
        Task SaveChangesAsync();
        Task<LightSource?> FetchLightSourceByIdAsync(Guid id);
        Task<LightSource> CreateLightSourceAsync(LightSource light);
        Task UpdateLightSourceAsync(LightSource light);
        Task DeleteLightSourceAsync(LightSource light);
    }
}
