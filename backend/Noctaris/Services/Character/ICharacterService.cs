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
        /// <summary>
        /// Writes a sheet patch (token's own sheet when the character does not share it, else the character's)
        /// and broadcasts it. No permission check: callers check first.
        /// </summary>
        Task<Noctaris.DTOs.GameSystem.SheetUpdateResultDto> ApplySheetPatchAsync(Character character, Token? token, Guid campaignId, string gameSystemKey, string? gameSystemConfig, string patchJson, string? originClientId);
        Task<CharacterDto> CreateCharacter(CharacterDto characterDto, string originClientId);
        Task<ICollection<CharacterDto>> FetchAllByIdUser(Guid id);
        // campaignId = campaign the GM edits from (its Actors folder, its players as owner candidates).
        Task UpdateCharacter(CharacterDto worldDto, Guid campaignId, string originClientId);
        Task DeleteCharacter(Guid id, Guid userId, string originClientId);
        Task<ICollection<CharacterDto>> FetchAllByIdCampaign(Guid idCampaign);
        Task<ICollection<CharacterDto>> FetchLoreByWorldAsync(Guid worldId);
        Task<ICollection<CharacterDto>> FetchAllByWorldAsync(Guid worldId);
        // campaignId = campaign of the action (its settings and status apply); null = the character's origin.
        Task<Noctaris.DTOs.GameSystem.SheetUpdateResultDto> UpdateSheet(Guid characterId, Guid? tokenId, Guid? campaignId, string patchJson, Guid userId, string? originClientId);
        Task<ICollection<MediaFileDto>> GetWardrobeImages(Guid characterId, Guid campaignId);
        Task<CharacterDto> SetWardrobeSkin(Guid characterId, Guid mediaFileId, Guid campaignId, string? originClientId);
        Task<CharacterDto> SetLightEnabledAsync(Guid characterId, bool enabled, Guid campaignId, string? originClientId);
        /// <summary>Turns the sync of a shared character on / off in a campaign other than its origin.</summary>
        Task<CharacterDto> SetSyncAsync(Guid characterId, Guid campaignId, bool isSynced, string? originClientId);

        // Dossiers de personnages
        Task<ICollection<CharacterFolderDto>> FetchFoldersByCampaign(Guid campaignId);
        Task<CharacterFolderDto> CreateFolder(CharacterFolderDto folderDto);
        Task<CharacterFolderDto> UpdateFolder(CharacterFolderDto folderDto);
        Task DeleteFolder(Guid id);
    }
}
