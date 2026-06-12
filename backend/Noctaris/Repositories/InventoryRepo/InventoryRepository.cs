using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.Entities;

namespace Noctaris.Repositories.InventoryRepo
{
    public class InventoryRepository : IInventoryRepository
    {
        private readonly NoctarisContext _context;

        public InventoryRepository(NoctarisContext context)
        {
            _context = context;
        }

        public async Task<ICollection<InventoryItem>> GetByCharacterAsync(Guid characterId)
        {
            return await _context.InventoryItems
                .Where(i => i.CharacterId == characterId)
                .OrderBy(i => i.CreatedAt)
                .ToListAsync();
        }

        public async Task<InventoryItem?> GetByIdAsync(Guid id)
        {
            return await _context.InventoryItems
                .Include(i => i.Character)
                    .ThenInclude(c => c.Owner)
                .Include(i => i.Character)
                    .ThenInclude(c => c.Campaign)
                        .ThenInclude(camp => camp.CampaignUserRoles)
                .Include(i => i.Character)
                    .ThenInclude(c => c.Campaign)
                        .ThenInclude(camp => camp.World)
                            .ThenInclude(w => w.Owner)
                .FirstOrDefaultAsync(i => i.Id == id);
        }

        public async Task<InventoryItem> CreateAsync(InventoryItem item)
        {
            _context.InventoryItems.Add(item);
            await _context.SaveChangesAsync();
            return item;
        }

        public async Task UpdateAsync(InventoryItem item)
        {
            _context.InventoryItems.Update(item);
            await _context.SaveChangesAsync();
        }

        public async Task DeleteAsync(InventoryItem item)
        {
            _context.InventoryItems.Remove(item);
            await _context.SaveChangesAsync();
        }
    }
}
