using Noctaris.DTOs.Media;
using Noctaris.DTOs.World;
using Noctaris.Entities;
using System.Threading.Tasks;

namespace Noctaris.Services.CharacterService
{
    public interface ICharacterService
    {
        Task<CharacterDto> FetchCharacterById(Guid id);
        Task<CharacterDto> CreateCharacter(CharacterDto characterDto, string originClientId);
        Task<ICollection<CharacterDto>> FetchAllByIdUser(Guid id);
        Task UpdateCharacter(CharacterDto worldDto, string originClientId);
        Task DeleteCharacter(Guid id, Guid userId, string originClientId);
        Task<ICollection<CharacterDto>> FetchAllByIdCampaign(Guid idCampaign);
        Task<ICollection<CharacterDto>> FetchLoreByWorldAsync(Guid worldId);
        Task<ICollection<CharacterDto>> FetchAllByWorldAsync(Guid worldId);
        Task<Noctaris.DTOs.GameSystem.SheetUpdateResultDto> UpdateSheet(Guid characterId, Guid? tokenId, string patchJson, Guid userId, string? originClientId);
        Task<ICollection<MediaFileDto>> GetWardrobeImages(Guid characterId);
        Task<CharacterDto> SetWardrobeSkin(Guid characterId, Guid mediaFileId, string? originClientId);

        // Dossiers de personnages
        Task<ICollection<CharacterFolderDto>> FetchFoldersByCampaign(Guid campaignId);
        Task<CharacterFolderDto> CreateFolder(CharacterFolderDto folderDto);
        Task<CharacterFolderDto> UpdateFolder(CharacterFolderDto folderDto);
        Task DeleteFolder(Guid id);
    }
}
