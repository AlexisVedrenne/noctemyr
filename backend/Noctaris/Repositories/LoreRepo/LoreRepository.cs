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

        public async Task<ICollection<LoreArticle>> FetchByWorldAsync(Guid worldId, bool publicOnly = false)
        {
            var query = _context.LoreArticles
                .Include(a => a.Character)
                .Where(a => a.WorldId == worldId && a.CharacterId == null);
            if (publicOnly)
                query = query.Where(a => a.IsPublic);
            return await query.OrderBy(a => a.Order).ThenBy(a => a.CreatedAt).ToListAsync();
        }

        public async Task<ICollection<LoreArticle>> FetchByCharacterAsync(Guid characterId, bool publicOnly = false)
        {
            var query = _context.LoreArticles
                .Include(a => a.Character)
                .Where(a => a.CharacterId == characterId);
            if (publicOnly)
                query = query.Where(a => a.IsPublic);
            return await query.OrderBy(a => a.Order).ThenBy(a => a.CreatedAt).ToListAsync();
        }

        public async Task<LoreArticle?> FetchByIdAsync(Guid id)
        {
            return await _context.LoreArticles.SingleOrDefaultAsync(a => a.Id == id);
        }

        public async Task<LoreArticle> CreateAsync(LoreArticle article)
        {
            _context.LoreArticles.Add(article);
            await _context.SaveChangesAsync();
            return await _context.LoreArticles.SingleAsync(a => a.Id == article.Id);
        }

        public async Task<LoreArticle> UpdateAsync(LoreArticle article)
        {
            article.UpdatedAt = DateTime.UtcNow;
            _context.LoreArticles.Update(article);
            await _context.SaveChangesAsync();
            return await _context.LoreArticles.SingleAsync(a => a.Id == article.Id);
        }

        public async Task DeleteAsync(LoreArticle article)
        {
            _context.LoreArticles.Remove(article);
            await _context.SaveChangesAsync();
        }
    }
}
