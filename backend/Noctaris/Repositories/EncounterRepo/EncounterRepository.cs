using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.Entities;

namespace Noctaris.Repositories.EncounterRepo
{
    public class EncounterRepository : IEncounterRepository
    {
        private readonly NoctarisContext _context;

        public EncounterRepository(NoctarisContext context)
        {
            _context = context;
        }

        public async Task<IEnumerable<EncounterTemplate>> FetchByCampaignIdAsync(Guid campaignId)
        {
            return await _context.EncounterTemplates
                .Include(t => t.Entries).ThenInclude(e => e.Character)
                .Where(t => t.CampaignId == campaignId)
                .OrderBy(t => t.CreatedAt)
                .ToListAsync();
        }

        public async Task<EncounterTemplate?> FetchByIdAsync(Guid id)
        {
            return await _context.EncounterTemplates
                .Include(t => t.Entries).ThenInclude(e => e.Character)
                .SingleOrDefaultAsync(t => t.Id == id);
        }

        public async Task<EncounterTemplate> CreateAsync(EncounterTemplate template)
        {
            _context.EncounterTemplates.Add(template);
            await _context.SaveChangesAsync();
            return template;
        }

        public async Task<EncounterTemplate> UpdateAsync(EncounterTemplate template)
        {
            template.UpdatedAt = DateTime.UtcNow;
            _context.EncounterTemplates.Update(template);
            await _context.SaveChangesAsync();
            return template;
        }

        public async Task DeleteAsync(Guid id)
        {
            var template = await _context.EncounterTemplates.FindAsync(id);
            if (template != null)
            {
                _context.EncounterTemplates.Remove(template);
                await _context.SaveChangesAsync();
            }
        }
    }
}
