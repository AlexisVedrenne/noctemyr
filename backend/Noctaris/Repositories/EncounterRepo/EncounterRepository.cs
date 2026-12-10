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

        public async Task<EncounterTemplate> UpdateAsync(EncounterTemplate template, ICollection<EncounterTemplateEntry> newEntries)
        {
            // The template is tracked: its own changes are picked up by SaveChanges. The new entries
            // are added explicitly — their Id is set client-side, so Update() saw them as existing
            // rows and issued UPDATEs that matched nothing (concurrency exception, 500).
            _context.EncounterTemplateEntries.RemoveRange(template.Entries);
            _context.EncounterTemplateEntries.AddRange(newEntries);
            template.UpdatedAt = DateTime.UtcNow;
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

        public async Task DeleteEntriesForCharacterAsync(Guid campaignId, Guid characterId)
        {
            var entries = await _context.EncounterTemplateEntries
                .Where(e => e.CharacterId == characterId && e.Template.CampaignId == campaignId)
                .ToListAsync();
            if (entries.Count == 0) return;
            _context.EncounterTemplateEntries.RemoveRange(entries);
            await _context.SaveChangesAsync();
        }
    }
}
