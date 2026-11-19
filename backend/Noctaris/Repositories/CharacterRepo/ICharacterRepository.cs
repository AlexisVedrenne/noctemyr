using Noctaris.Entities;

namespace Noctaris.Repositories.CharacterRepo
{
    public interface ICharacterRepository
    {
        Task<Character?> FetchCharacterByIdAsync(Guid id);
        Task<bool> ExistsInCampaignAsync(Guid characterId, Guid campaignId);
        Task<bool> AllInCampaignAsync(IEnumerable<Guid> characterIds, Guid campaignId);
        Task<Dictionary<Guid, Character>> FetchByIdsAsync(IEnumerable<Guid> ids);
        Task<Character> CreateCharacterAsync(Character character);
        Task<ICollection<Character>> FetchAllByIdUserAsync(Guid id);
        Task UpdateCharacterAsync(Character character);
        Task DeleteCharacterAsync(Guid id);
        Task<ICollection<Character>> FetchAllByCampaignIdAsync(Guid campaignId);
        Task<ICollection<Character>> FetchLoreByWorldAsync(Guid worldId);
        Task<ICollection<Character>> FetchAllByWorldAsync(Guid worldId);

        // Dossiers de personnages
        Task<ICollection<CharacterFolder>> FetchFoldersByCampaignAsync(Guid campaignId);
        Task<CharacterFolder?> FetchFolderByIdAsync(Guid id);
        Task<CharacterFolder> CreateFolderAsync(CharacterFolder folder);
        Task UpdateFolderAsync(CharacterFolder folder);
        Task DeleteFolderAsync(CharacterFolder folder);
    }
}
