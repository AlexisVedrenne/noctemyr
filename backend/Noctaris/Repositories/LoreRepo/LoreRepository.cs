using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.Entities;

namespace Noctaris.Repositories.LoreRepo
{
    public class LoreRepository : ILoreRepository
    {
        private readonly NoctarisContext _context;

        public LoreRepository(NoctarisContext context)
        {
            _context = context;
        }

        public async Task<ICollection<LoreArticle>> FetchByWorldAsync(Guid worldId, Guid? visibleTo = null)
        {
            var query = _context.LoreArticles
                .Include(a => a.Character).ThenInclude(c => c!.Owner)
                .Where(a => a.WorldId == worldId && a.CharacterId == null);
            // Not the world owner: public articles, plus the private drafts they wrote.
            if (visibleTo.HasValue)
                query = query.Where(a => a.IsPublic || a.AuthorId == visibleTo);
            return await query.OrderBy(a => a.Order).ThenBy(a => a.CreatedAt).ToListAsync();
        }

        public async Task<Dictionary<Guid, int>> CountByWorldsAsync(ICollection<Guid> worldIds, Guid? visibleTo = null)
        {
            if (worldIds.Count == 0) return new Dictionary<Guid, int>();
            var query = _context.LoreArticles.Where(a => worldIds.Contains(a.WorldId) && a.CharacterId == null);
            if (visibleTo.HasValue)
                query = query.Where(a => a.IsPublic || a.AuthorId == visibleTo);
            return await query.GroupBy(a => a.WorldId)
                .Select(g => new { g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.Key, x => x.Count);
        }

        public async Task<ICollection<LoreArticle>> FetchByCharacterAsync(Guid characterId, Guid? visibleTo = null)
        {
            var query = _context.LoreArticles
                .Include(a => a.Character).ThenInclude(c => c!.Owner)
                .Where(a => a.CharacterId == characterId);
            if (visibleTo.HasValue)
                query = query.Where(a => a.IsPublic || a.AuthorId == visibleTo);
            return await query.OrderBy(a => a.Order).ThenBy(a => a.CreatedAt).ToListAsync();
        }

        public async Task<LoreArticle?> FetchByIdAsync(Guid id)
        {
            return await _context.LoreArticles
                .Include(a => a.Character).ThenInclude(c => c!.Owner)
                .SingleOrDefaultAsync(a => a.Id == id);
        }

        public async Task<LoreArticle> CreateAsync(LoreArticle article)
        {
            _context.LoreArticles.Add(article);
            await _context.SaveChangesAsync();
            return await _context.LoreArticles
                .Include(a => a.Character).ThenInclude(c => c!.Owner)
                .SingleAsync(a => a.Id == article.Id);
        }

        public async Task<LoreArticle> UpdateAsync(LoreArticle article)
        {
            article.UpdatedAt = DateTime.UtcNow;
            _context.LoreArticles.Update(article);
            await _context.SaveChangesAsync();
            return await _context.LoreArticles
                .Include(a => a.Character).ThenInclude(c => c!.Owner)
                .SingleAsync(a => a.Id == article.Id);
        }

        public async Task DeleteAsync(LoreArticle article)
        {
            _context.LoreArticles.Remove(article);
            await _context.SaveChangesAsync();
        }
    }
}
