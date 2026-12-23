using Noctaris.DTOs.Media;
using Noctaris.DTOs.World;
using Noctaris.Entities;
using System.Threading.Tasks;

namespace Noctaris.Services.CharacterService
{
    public interface ICharacterService
    {
        // campaignId = campaign the character is shown to (its version, its Actors folder); null = origin.
        Task<CharacterDto> FetchCharacterById(Guid id, Guid? campaignId = null);
        Task<CharacterDto> CreateCharacter(CharacterDto characterDto, string originClientId);
        Task<ICollection<CharacterDto>> FetchAllByIdUser(Guid id);
        // campaignId = campaign the GM edits from (its Actors folder, its players as owner candidates).
        Task UpdateCharacter(CharacterDto worldDto, Guid campaignId, string originClientId);
        Task DeleteCharacter(Guid id, Guid userId, string originClientId);
        Task<ICollection<CharacterDto>> FetchAllByIdCampaign(Guid idCampaign);
        Task<ICollection<CharacterDto>> FetchLoreByWorldAsync(Guid worldId);
        Task<ICollection<CharacterDto>> FetchAllByWorldAsync(Guid worldId);
        Task<ICollection<MediaFileDto>> GetWardrobeImages(Guid characterId, Guid campaignId);
        Task<CharacterDto> SetWardrobeSkin(Guid characterId, Guid mediaFileId, Guid campaignId, string? originClientId);
        Task<CharacterDto> SetLightEnabledAsync(Guid characterId, bool enabled, Guid campaignId, string? originClientId);
    }
}
