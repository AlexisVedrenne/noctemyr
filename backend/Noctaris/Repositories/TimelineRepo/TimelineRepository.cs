using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.Entities;

namespace Noctaris.Repositories.TimelineRepo
{
    public class TimelineRepository : ITimelineRepository
    {
        private readonly NoctarisContext _context;

        public TimelineRepository(NoctarisContext context)
        {
            _context = context;
        }

        public async Task<ICollection<TimelineEvent>> FetchByWorldAsync(Guid worldId, bool publicOnly = false)
        {
            var query = _context.TimelineEvents.Where(e => e.WorldId == worldId);
            if (publicOnly)
                query = query.Where(e => e.IsPublic);
            return await query.OrderBy(e => e.SortOrder).ThenBy(e => e.CreatedAt).ToListAsync();
        }

        public async Task<Dictionary<Guid, int>> CountByWorldsAsync(ICollection<Guid> worldIds, bool publicOnly = false)
        {
            if (worldIds.Count == 0) return new Dictionary<Guid, int>();
            var query = _context.TimelineEvents.Where(e => worldIds.Contains(e.WorldId));
            if (publicOnly)
                query = query.Where(e => e.IsPublic);
            return await query.GroupBy(e => e.WorldId)
                .Select(g => new { g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.Key, x => x.Count);
        }

        public async Task<TimelineEvent?> FetchByIdAsync(Guid id)
        {
            return await _context.TimelineEvents.SingleOrDefaultAsync(e => e.Id == id);
        }

        public async Task<TimelineEvent> CreateAsync(TimelineEvent evt)
        {
            _context.TimelineEvents.Add(evt);
            await _context.SaveChangesAsync();
            return await _context.TimelineEvents.SingleAsync(e => e.Id == evt.Id);
        }

        public async Task<TimelineEvent> UpdateAsync(TimelineEvent evt)
        {
            evt.UpdatedAt = DateTime.UtcNow;
            _context.TimelineEvents.Update(evt);
            await _context.SaveChangesAsync();
            return await _context.TimelineEvents.SingleAsync(e => e.Id == evt.Id);
        }

        public async Task DeleteAsync(TimelineEvent evt)
        {
            _context.TimelineEvents.Remove(evt);
            await _context.SaveChangesAsync();
        }
    }
}
