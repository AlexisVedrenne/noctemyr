using Noctaris.Entities;

namespace Noctaris.Repositories.LoreRepo
{
    public interface ILoreRepository
    {
        /// <summary><paramref name="visibleTo"/> null = everything (world owner); else public articles and that user's drafts.</summary>
        Task<ICollection<LoreArticle>> FetchByWorldAsync(Guid worldId, Guid? visibleTo = null);
        /// <summary>World-level articles per world, with the same visibility as FetchByWorldAsync.</summary>
        Task<Dictionary<Guid, int>> CountByWorldsAsync(ICollection<Guid> worldIds, Guid? visibleTo = null);
        Task<ICollection<LoreArticle>> FetchByCharacterAsync(Guid characterId, Guid? visibleTo = null);
        Task<LoreArticle?> FetchByIdAsync(Guid id);
        Task<LoreArticle> CreateAsync(LoreArticle article);
        Task<LoreArticle> UpdateAsync(LoreArticle article);
        Task DeleteAsync(LoreArticle article);
    }
}
