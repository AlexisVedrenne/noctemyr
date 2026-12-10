using Noctaris.Entities;

namespace Noctaris.Repositories.CharacterRepo
{
    public interface ICharacterRepository
    {
        Task<Character?> FetchCharacterByIdAsync(Guid id);
        Task<bool> ExistsInCampaignAsync(Guid characterId, Guid campaignId);
        Task<bool> AllInCampaignAsync(IEnumerable<Guid> characterIds, Guid campaignId);
        // Shared characters: link rows of a campaign by character id, one link, every campaign
        // of a character (origin first, then by date added).
        Task<Dictionary<Guid, CampaignCharacter>> FetchLinksByCampaignAsync(Guid campaignId);
        Task<CampaignCharacter?> FetchLinkAsync(Guid characterId, Guid campaignId);
        Task UpdateLinkAsync(CampaignCharacter link);
        Task<List<CampaignCharacter>> FetchLinksByCharacterAsync(Guid characterId);
        // Links of a campaign that turned the sync off, for these characters (by character id).
        Task<Dictionary<Guid, CampaignCharacter>> FetchUnsyncedLinksAsync(Guid campaignId, IEnumerable<Guid> characterIds);
        Task<List<Guid>> FetchCampaignIdsAsync(Guid characterId);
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
