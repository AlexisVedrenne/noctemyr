using Noctaris.Entities;

namespace Noctaris.Repositories.LoreRepo
{
    public interface ILoreRepository
    {
        Task<ICollection<LoreArticle>> FetchByWorldAsync(Guid worldId, bool publicOnly = false);
        Task<ICollection<LoreArticle>> FetchByCharacterAsync(Guid characterId, bool publicOnly = false);
        Task<LoreArticle?> FetchByIdAsync(Guid id);
        Task<LoreArticle> CreateAsync(LoreArticle article);
        Task<LoreArticle> UpdateAsync(LoreArticle article);
        Task DeleteAsync(LoreArticle article);
    }
}
