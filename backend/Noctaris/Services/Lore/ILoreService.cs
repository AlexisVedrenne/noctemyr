using Noctaris.DTOs.World;

namespace Noctaris.Services.Lore
{
    public interface ILoreService
    {
        Task<ICollection<LoreArticleDto>> FetchByWorldAsync(Guid worldId, bool isOwner);
        Task<ICollection<LoreArticleDto>> FetchByCharacterAsync(Guid worldId, Guid characterId, bool isOwner);
        Task<LoreArticleDto> CreateAsync(CreateLoreArticleDto dto, Guid requestingUserId);
        Task<LoreArticleDto> UpdateAsync(Guid worldId, UpdateLoreArticleDto dto, Guid requestingUserId);
        Task DeleteAsync(Guid worldId, Guid articleId, Guid requestingUserId);
    }
}
