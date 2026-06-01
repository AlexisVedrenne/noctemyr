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
            try
            {
                return await _context.Maps
                    .Include(m => m.Stages)
                        .ThenInclude(s => s.Portals)
                    .Include(m => m.Stages)
                        .ThenInclude(s => s.Walls)
                    .Where(m => m.Campaign.Id == idCompaign).ToListAsync();
            }
            catch (Exception ex)
            {
                throw new Exception("Erreur lors de la récupération des scénes", ex);
            }

        }
        public async Task<Map> CreateMapAsync(Map map)
        {
            try
            {
                _context.Maps.Add(map);
                await _context.SaveChangesAsync();
                return await this.FetchMapByIdAsync(map.Id);
            }
            catch (Exception ex)
            {
                throw new Exception("Erreur lors de la création d'une scéne.", ex);
            }
        }

        public async Task DeleteMapAsync(Map map)
        {
            try
            {
                foreach(var stage in map.Stages)
                {
                    _context.Remove(stage);
                }
                _context.Remove(map);
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                throw new Exception("Erreur lors de la création d'une scéne.", ex);
            }
        }

        public async Task<Map> FetchMapByIdAsync(Guid id)
        {
            try
            {
                return await _context.Maps
                    .Include(m => m.Stages)
                    .Include(m=>m.Campaign)
                    .SingleOrDefaultAsync(m => m.Id == id);
            }
            catch (Exception ex)
            {
                throw new Exception("Erreur lors de la récupération d'un map.", ex);
            }
        }
        public async Task<MapStage> CreateMapStageAsync(MapStage stage)
        {
            try
            {
                _context.MapStages.Add(stage);
                await _context.SaveChangesAsync();
                var stageCreated = await this.FetchMapStageAsync(stage.Id);
                return stageCreated;
            }
            catch (Exception ex)
            {
                throw new Exception("Erreur lors de la récupération d'un map.", ex);
            }
        }
        public async Task UpdateMapAsync(Map map)
        {
            try
            {
                _context.Maps.Update(map);
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                throw new Exception("Erreur lors de la récupération d'un map.", ex);
            }
        }
        public async Task DeleteMapStageAsync(MapStage stage)
        {
            try
            {
                _context.MapStages.Remove(stage);
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                throw new Exception("Erreur lors de la suppression d'une carte.", ex);
            }
        }
        public async Task<MapStage?> FetchMapStageAsync(Guid id)
        {
            try
            {
                return await _context.MapStages
                    .Include(s => s.Map)
                        .ThenInclude(m => m.Campaign)
                    .Include(s => s.Portals)
                    .SingleOrDefaultAsync(m => m.Id == id);
            }
            catch (Exception ex)
            {
                throw new Exception("Erreur lors de la récupération d'une carte.", ex);
            }
        }
        public async Task UpdateMapStageAsync(MapStage mapStage)
        {
            try
            {
                _context.MapStages.Update(mapStage);
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                throw new Exception("Erreur lors de la mise à jour d'une carte.", ex);
            }
        }

        public async Task<MapStage?> FetchMapStageByIdAsync(Guid id)
        {
            try
            {
                return await _context.MapStages.SingleOrDefaultAsync(m => m.Id == id);
            }
            catch (Exception ex)
            {
                throw new Exception("Erreur lors de la récupération d'une carte.", ex);
            }
        }

        public async Task<ICollection<StagePortal>> FetchPortalsByStageAsync(Guid stageId)
        {
            try
            {
                return await _context.StagePortals
                    .Where(p => p.SourceStageId == stageId)
                    .ToListAsync();
            }
            catch (Exception ex)
            {
                throw new Exception("Erreur lors de la récupération des portails.", ex);
            }
        }

        public async Task<StagePortal?> FetchPortalByIdAsync(Guid id)
        {
            try
            {
                return await _context.StagePortals
                    .Include(p => p.SourceStage)
                        .ThenInclude(s => s.Map)
                            .ThenInclude(m => m.Campaign)
                    .Include(p => p.TargetStage)
                    .Include(p => p.ReturnPortal)
                    .SingleOrDefaultAsync(p => p.Id == id);
            }
            catch (Exception ex)
            {
                throw new Exception("Erreur lors de la récupération d'un portail.", ex);
            }
        }

        public async Task<StagePortal> CreatePortalAsync(StagePortal portal)
        {
            try
            {
                _context.StagePortals.Add(portal);
                await _context.SaveChangesAsync();
                return await FetchPortalByIdAsync(portal.Id) ?? portal;
            }
            catch (Exception ex)
            {
                throw new Exception("Erreur lors de la création d'un portail.", ex);
            }
        }

        public async Task UpdatePortalAsync(StagePortal portal)
        {
            try
            {
                _context.StagePortals.Update(portal);
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                throw new Exception("Erreur lors de la mise à jour d'un portail.", ex);
            }
        }

        public async Task DeletePortalAsync(StagePortal portal)
        {
            try
            {
                _context.StagePortals.Remove(portal);
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                throw new Exception("Erreur lors de la suppression d'un portail.", ex);
            }
        }

        public async Task<ICollection<Wall>> FetchWallsByStageAsync(Guid stageId)
        {
            try
            {
                return await _context.Walls
                    .Where(w => w.MapStageId == stageId)
                    .ToListAsync();
            }
            catch (Exception ex)
            {
                throw new Exception("Erreur lors de la récupération des murs.", ex);
            }
        }

        public async Task<Wall?> FetchWallByIdAsync(Guid id)
        {
            try
            {
                return await _context.Walls.SingleOrDefaultAsync(w => w.Id == id);
            }
            catch (Exception ex)
            {
                throw new Exception("Erreur lors de la récupération d'un mur.", ex);
            }
        }

        public async Task<Wall> CreateWallAsync(Wall wall)
        {
            try
            {
                _context.Walls.Add(wall);
                await _context.SaveChangesAsync();
                return wall;
            }
            catch (Exception ex)
            {
                throw new Exception("Erreur lors de la création d'un mur.", ex);
            }
        }

        public async Task UpdateWallAsync(Wall wall)
        {
            try
            {
                _context.Walls.Update(wall);
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                throw new Exception("Erreur lors de la mise à jour d'un mur.", ex);
            }
        }

        public async Task DeleteWallAsync(Wall wall)
        {
            try
            {
                _context.Walls.Remove(wall);
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                throw new Exception("Erreur lors de la suppression d'un mur.", ex);
            }
        }

        public async Task<ICollection<LightSource>> FetchLightSourcesByStageAsync(Guid stageId)
        {
            try
            {
                return await _context.LightSources
                    .Where(l => l.MapStageId == stageId)
                    .ToListAsync();
            }
            catch (Exception ex)
            {
                throw new Exception("Erreur lors de la récupération des sources lumineuses.", ex);
            }
        }

        public async Task<LightSource?> FetchLightSourceByIdAsync(Guid id)
        {
            try
            {
                return await _context.LightSources.SingleOrDefaultAsync(l => l.Id == id);
            }
            catch (Exception ex)
            {
                throw new Exception("Erreur lors de la récupération d'une source lumineuse.", ex);
            }
        }

        public async Task<LightSource> CreateLightSourceAsync(LightSource light)
        {
            try
            {
                _context.LightSources.Add(light);
                await _context.SaveChangesAsync();
                return light;
            }
            catch (Exception ex)
            {
                throw new Exception("Erreur lors de la création d'une source lumineuse.", ex);
            }
        }

        public async Task UpdateLightSourceAsync(LightSource light)
        {
            try
            {
                _context.LightSources.Update(light);
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                throw new Exception("Erreur lors de la mise à jour d'une source lumineuse.", ex);
            }
        }

        public async Task DeleteLightSourceAsync(LightSource light)
        {
            try
            {
                _context.LightSources.Remove(light);
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                throw new Exception("Erreur lors de la suppression d'une source lumineuse.", ex);
            }
        }
    }
}
