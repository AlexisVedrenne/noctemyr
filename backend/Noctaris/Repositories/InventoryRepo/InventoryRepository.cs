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

        public async Task<ICollection<InventoryItem>> GetByScopeAsync(Guid characterId, Guid? tokenId)
        {
            return await _context.InventoryItems
                .Where(i => i.CharacterId == characterId && i.TokenId == tokenId)
                .OrderBy(i => i.CreatedAt)
                .ToListAsync();
        }

        public async Task<ICollection<InventoryItem>> GetTokenItemsByCharacterAsync(Guid characterId)
        {
            return await _context.InventoryItems
                .Where(i => i.CharacterId == characterId && i.TokenId != null)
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
                .Include(i => i.Character)
                    .ThenInclude(c => c.CampaignLinks!)
                        .ThenInclude(l => l.Campaign)
                            .ThenInclude(camp => camp.CampaignUserRoles)
                .FirstOrDefaultAsync(i => i.Id == id);
        }

        public async Task<InventoryItem> CreateAsync(InventoryItem item)
        {
            _context.InventoryItems.Add(item);
            await _context.SaveChangesAsync();
            return item;
        }

        public async Task CreateRangeAsync(ICollection<InventoryItem> items)
        {
            if (items.Count == 0) return;
            _context.InventoryItems.AddRange(items);
            await _context.SaveChangesAsync();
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
