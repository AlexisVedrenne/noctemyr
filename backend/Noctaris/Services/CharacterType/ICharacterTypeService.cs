using Noctaris.DTOs.World;

namespace Noctaris.Services.CharacterTypeService
{
    public interface ICharacterTypeService
    {
        /// <summary>One of the user's own types (404 for another account's).</summary>
        Task<CharacterTypeDto> FetchCharacterTypeById(Guid id, Guid userId);
        Task<CharacterTypeDto> CreateCharacterType(CharacterTypeDto characterTypeDto, Guid userId);
        /// <summary>The user's own types, with the number of characters using each.</summary>
        Task<ICollection<CharacterTypeDto>> FetchMine(Guid userId);
        /// <summary>Types used in a campaign: those of its world's owner.</summary>
        Task<ICollection<CharacterTypeDto>> FetchForCampaign(Guid campaignId);
        Task UpdateCharacterType(CharacterTypeDto characterTypeDto, Guid userId);
        /// <summary>Deletes one of the user's types; its characters first move to <paramref name="replacementId"/> (required when used).</summary>
        Task DeleteCharacterType(Guid id, Guid? replacementId, Guid userId);
    }
}
