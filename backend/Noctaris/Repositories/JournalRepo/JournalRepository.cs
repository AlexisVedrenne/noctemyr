using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.Entities;

namespace Noctaris.Repositories.JournalRepo
{
    public class JournalRepository : IJournalRepository
    {
        private readonly NoctarisContext _context;

        public JournalRepository(NoctarisContext context)
        {
            _context = context;
        }

        public async Task<ICollection<JournalEntry>> FetchByCampaignAsync(Guid campaignId, bool publicOnly = false)
        {
            var query = _context.JournalEntries
                .Where(e => e.CampaignId == campaignId);
            if (publicOnly)
                query = query.Where(e => e.IsPublic);
            return await query
                .Include(e => e.Author)
                .OrderByDescending(e => e.SessionDate ?? e.CreatedAt)
                .ToListAsync();
        }

        public async Task<JournalEntry?> FetchByIdAsync(Guid id)
        {
            return await _context.JournalEntries
                .Include(e => e.Author)
                .SingleOrDefaultAsync(e => e.Id == id);
        }

        public async Task<JournalEntry> CreateAsync(JournalEntry entry)
        {
            _context.JournalEntries.Add(entry);
            await _context.SaveChangesAsync();
            return await _context.JournalEntries
                .Include(e => e.Author)
                .SingleAsync(e => e.Id == entry.Id);
        }

        public async Task<JournalEntry> UpdateAsync(JournalEntry entry)
        {
            entry.UpdatedAt = DateTime.UtcNow;
            _context.JournalEntries.Update(entry);
            await _context.SaveChangesAsync();
            return await _context.JournalEntries
                .Include(e => e.Author)
                .SingleAsync(e => e.Id == entry.Id);
        }

        public async Task DeleteAsync(JournalEntry entry)
        {
            _context.JournalEntries.Remove(entry);
            await _context.SaveChangesAsync();
        }
    }
}
