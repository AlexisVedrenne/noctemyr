using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.Entities;
using Noctaris.Exceptions;

namespace Noctaris.Repositories.MapRepo
{
    public class MapRepository : IMapRepository
    {
        private readonly NoctarisContext _context;

        public MapRepository(NoctarisContext context)
        {
            _context = context;
        }

        public async Task<ICollection<Map>> FetchAllMapFromCampaignAsync(Guid idCompaign)
        {
            return await _context.Maps
                .Include(m => m.Stages)
                    .ThenInclude(s => s.Portals)
                .Include(m => m.Stages)
                    .ThenInclude(s => s.Walls)
                .Where(m => m.Campaign.Id == idCompaign).ToListAsync();

        }
        public async Task<Map> CreateMapAsync(Map map)
        {
            _context.Maps.Add(map);
            await _context.SaveChangesAsync();
            return await this.FetchMapByIdAsync(map.Id);
        }

        public async Task DeleteMapAsync(Map map)
        {
            foreach(var stage in map.Stages)
            {
                _context.Remove(stage);
            }
            _context.Remove(map);
            await _context.SaveChangesAsync();
        }

        /// <summary>
        /// A map with its levels and their portals: its levels are broadcast (map update, levels synced),
        /// and a level without its portals reached the clients with an empty list that wiped their stairs.
        /// </summary>
        public async Task<Map> FetchMapByIdAsync(Guid id)
        {
            return await _context.Maps
                .Include(m => m.Stages)
                    .ThenInclude(s => s.Portals)
                .Include(m=>m.Campaign)
                .SingleOrDefaultAsync(m => m.Id == id);
        }
        public async Task<MapStage> CreateMapStageAsync(MapStage stage)
        {
            _context.MapStages.Add(stage);
            await _context.SaveChangesAsync();
            var stageCreated = await this.FetchMapStageAsync(stage.Id);
            return stageCreated;
        }
        public async Task UpdateMapAsync(Map map)
        {
            _context.Maps.Update(map);
            await _context.SaveChangesAsync();
        }
        public async Task DeleteMapStageAsync(MapStage stage)
        {
            _context.MapStages.Remove(stage);
            await _context.SaveChangesAsync();
        }
        public async Task<MapStage?> FetchMapStageAsync(Guid id)
        {
            return await _context.MapStages
                .Include(s => s.Map)
                    .ThenInclude(m => m.Campaign)
                .Include(s => s.Portals)
                .SingleOrDefaultAsync(m => m.Id == id);
        }
        public async Task UpdateMapStageAsync(MapStage mapStage)
        {
            _context.MapStages.Update(mapStage);
            await _context.SaveChangesAsync();
        }

        public async Task<MapStage?> FetchMapStageByIdAsync(Guid id)
        {
            return await _context.MapStages.SingleOrDefaultAsync(m => m.Id == id);
        }

        public async Task<ICollection<StagePortal>> FetchPortalsByStageAsync(Guid stageId)
        {
            return await _context.StagePortals
                .Where(p => p.SourceStageId == stageId)
                .ToListAsync();
        }

        public async Task<StagePortal?> FetchPortalByIdAsync(Guid id)
        {
            return await _context.StagePortals
                .Include(p => p.SourceStage)
                    .ThenInclude(s => s.Map)
                        .ThenInclude(m => m.Campaign)
                .Include(p => p.TargetStage)
                .Include(p => p.ReturnPortal)
                .SingleOrDefaultAsync(p => p.Id == id);
        }

        public async Task<StagePortal> CreatePortalAsync(StagePortal portal)
        {
            _context.StagePortals.Add(portal);
            await _context.SaveChangesAsync();
            return await FetchPortalByIdAsync(portal.Id) ?? portal;
        }

        public async Task UpdatePortalAsync(StagePortal portal)
        {
            _context.StagePortals.Update(portal);
            await _context.SaveChangesAsync();
        }

        public async Task DeletePortalAsync(StagePortal portal)
        {
            _context.StagePortals.Remove(portal);
            await _context.SaveChangesAsync();
        }

        public async Task<ICollection<Wall>> FetchWallsByStageAsync(Guid stageId)
        {
            return await _context.Walls
                .Where(w => w.MapStageId == stageId)
                .ToListAsync();
        }

        public async Task<Wall?> FetchWallByIdAsync(Guid id)
        {
            return await _context.Walls.SingleOrDefaultAsync(w => w.Id == id);
        }

        public async Task<Wall> CreateWallAsync(Wall wall)
        {
            _context.Walls.Add(wall);
            await _context.SaveChangesAsync();
            return wall;
        }

        public async Task UpdateWallAsync(Wall wall)
        {
            _context.Walls.Update(wall);
            await _context.SaveChangesAsync();
        }

        public async Task DeleteWallAsync(Wall wall)
        {
            _context.Walls.Remove(wall);
            await _context.SaveChangesAsync();
        }

        public async Task<ICollection<Roof>> FetchRoofsByStageAsync(Guid stageId)
            => await _context.Roofs.Where(r => r.MapStageId == stageId).OrderBy(r => r.CreatedAt).ToListAsync();

        public async Task<Roof?> FetchRoofByIdAsync(Guid id)
            => await _context.Roofs.SingleOrDefaultAsync(r => r.Id == id);

        public async Task<Roof> CreateRoofAsync(Roof roof)
        {
            _context.Roofs.Add(roof);
            await _context.SaveChangesAsync();
            return roof;
        }

        public async Task UpdateRoofAsync(Roof roof)
        {
            _context.Roofs.Update(roof);
            await _context.SaveChangesAsync();
        }

        public async Task DeleteRoofAsync(Roof roof)
        {
            _context.Roofs.Remove(roof);
            await _context.SaveChangesAsync();
        }

        public async Task<ICollection<LightSource>> FetchLightSourcesByStageAsync(Guid stageId)
        {
            return await _context.LightSources
                .Where(l => l.MapStageId == stageId)
                .ToListAsync();
        }

        public async Task<ICollection<LightSource>> FetchLightSourcesByMapAsync(Guid mapId)
        {
            return await _context.LightSources
                .Where(l => l.MapStage.Map.Id == mapId)
                .ToListAsync();
        }

        public async Task SaveChangesAsync()
        {
            await _context.SaveChangesAsync();
        }

        public async Task<LightSource?> FetchLightSourceByIdAsync(Guid id)
        {
            return await _context.LightSources.SingleOrDefaultAsync(l => l.Id == id);
        }

        public async Task<LightSource> CreateLightSourceAsync(LightSource light)
        {
            _context.LightSources.Add(light);
            await _context.SaveChangesAsync();
            return light;
        }

        public async Task UpdateLightSourceAsync(LightSource light)
        {
            _context.LightSources.Update(light);
            await _context.SaveChangesAsync();
        }

        public async Task DeleteLightSourceAsync(LightSource light)
        {
            _context.LightSources.Remove(light);
            await _context.SaveChangesAsync();
        }
    }
}
