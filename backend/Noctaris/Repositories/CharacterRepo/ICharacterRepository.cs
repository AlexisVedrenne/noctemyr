using Noctaris.Entities;

namespace Noctaris.Repositories.CharacterRepo
{
    public interface ICharacterRepository
    {
        Task<Character?> FetchCharacterByIdAsync(Guid id);
        Task<Character> CreateCharacterAsync(Character character);
        Task<ICollection<Character>> FetchAllByIdUserAsync(Guid id);
        Task UpdateCharacterAsync(Character character);
        Task DeleteCharacterAsync(Guid id);
        Task<ICollection<Character>> FetchAllByCampaignIdAsync(Guid campaignId);
        Task<ICollection<Character>> FetchLoreByWorldAsync(Guid worldId);
        Task<ICollection<Character>> FetchAllByWorldAsync(Guid worldId);
    }
}
