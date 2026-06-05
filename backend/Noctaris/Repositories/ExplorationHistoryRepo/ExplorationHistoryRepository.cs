using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.Entities;

namespace Noctaris.Repositories.ExplorationHistoryRepo
{
    public class ExplorationHistoryRepository : IExplorationHistoryRepository
    {
        private readonly NoctarisContext _context;

        public ExplorationHistoryRepository(NoctarisContext context)
        {
            _context = context;
        }

        public async Task<ExplorationHistory?> FetchByCharacterAndStageAsync(Guid characterId, Guid mapStageId)
        {
            try
            {
                return await _context.ExplorationHistories
                    .OrderByDescending(e => e.UpdatedAt)
                    .FirstOrDefaultAsync(e => e.CharacterId == characterId && e.MapStageId == mapStageId);
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de récupérer l'historique d'exploration.", ex);
            }
        }

        public async Task<ExplorationHistory> CreateAsync(ExplorationHistory exploration)
        {
            try
            {
                _context.ExplorationHistories.Add(exploration);
                await _context.SaveChangesAsync();
                return exploration;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de créer l'historique d'exploration.", ex);
            }
        }

        public async Task UpdateAsync(ExplorationHistory exploration)
        {
            try
            {
                _context.ExplorationHistories.Update(exploration);
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de mettre à jour l'historique d'exploration.", ex);
            }
        }

        public async Task DeleteAsync(ExplorationHistory exploration)
        {
            try
            {
                _context.ExplorationHistories.Remove(exploration);
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de supprimer l'historique d'exploration.", ex);
            }
        }

        public async Task DeleteByStageAsync(Guid mapStageId)
        {
            try
            {
                var records = await _context.ExplorationHistories
                    .Where(e => e.MapStageId == mapStageId)
                    .ToListAsync();
                _context.ExplorationHistories.RemoveRange(records);
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de réinitialiser l'exploration du stage.", ex);
            }
        }
    }
}
