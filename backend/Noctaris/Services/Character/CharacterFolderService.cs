using Noctaris.DTOs.World;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Mappers;
using Noctaris.Repositories.CampaignRepo;
using Noctaris.Repositories.CharacterRepo;

namespace Noctaris.Services.CharacterService
{
    /// <summary>Folders of a campaign's Actors panel.</summary>
    public interface ICharacterFolderService
    {
        Task<ICollection<CharacterFolderDto>> FetchFoldersByCampaign(Guid campaignId);
        Task<CharacterFolderDto> CreateFolder(CharacterFolderDto folderDto);
        Task<CharacterFolderDto> UpdateFolder(CharacterFolderDto folderDto);
        Task DeleteFolder(Guid id);
    }

    public class CharacterFolderService : ICharacterFolderService
    {
        private readonly ICharacterRepository _characterRepository;
        private readonly ICampaignRepository _campaignRepository;

        public CharacterFolderService(ICharacterRepository characterRepository, ICampaignRepository campaignRepository)
        {
            _characterRepository = characterRepository;
            _campaignRepository = campaignRepository;
        }

        public async Task<ICollection<CharacterFolderDto>> FetchFoldersByCampaign(Guid campaignId)
        {
            var folders = await _characterRepository.FetchFoldersByCampaignAsync(campaignId);
            return folders.ToCharacterFolderDtos();
        }

        public async Task<CharacterFolderDto> CreateFolder(CharacterFolderDto folderDto)
        {
            if (string.IsNullOrWhiteSpace(folderDto.Name))
                throw new AppException("Le nom du dossier est requis.", 400);

            var campaign = await _campaignRepository.FetchCampaignByIdAsync(folderDto.CampaignId);
            if (campaign == null)
                throw new AppException("Cette campagne n'existe pas.", 404);

            if (folderDto.ParentFolderId.HasValue)
            {
                var parent = await _characterRepository.FetchFolderByIdAsync(folderDto.ParentFolderId.Value);
                if (parent == null || parent.CampaignId != folderDto.CampaignId)
                    throw new AppException("Dossier parent introuvable dans cette campagne.", 404);
            }

            var folder = new CharacterFolder
            {
                CampaignId = folderDto.CampaignId,
                Name = folderDto.Name.Trim(),
                ParentFolderId = folderDto.ParentFolderId,
            };
            await _characterRepository.CreateFolderAsync(folder);
            return folder.ToCharacterFolderDto();
        }

        public async Task<CharacterFolderDto> UpdateFolder(CharacterFolderDto folderDto)
        {
            var folder = await _characterRepository.FetchFolderByIdAsync(folderDto.Id);
            if (folder == null)
                throw new AppException("Dossier introuvable.", 404);

            if (string.IsNullOrWhiteSpace(folderDto.Name))
                throw new AppException("Le nom du dossier est requis.", 400);

            if (folderDto.ParentFolderId.HasValue)
            {
                if (folderDto.ParentFolderId.Value == folder.Id)
                    throw new AppException("Un dossier ne peut pas être son propre parent.", 400);

                var parent = await _characterRepository.FetchFolderByIdAsync(folderDto.ParentFolderId.Value);
                if (parent == null || parent.CampaignId != folder.CampaignId)
                    throw new AppException("Dossier parent introuvable dans cette campagne.", 404);

                // Garde anti-cycle : remonte la chaîne des parents
                var cursor = parent;
                while (cursor.ParentFolderId.HasValue)
                {
                    if (cursor.ParentFolderId.Value == folder.Id)
                        throw new AppException("Déplacement impossible : cela créerait un cycle de dossiers.", 400);
                    cursor = await _characterRepository.FetchFolderByIdAsync(cursor.ParentFolderId.Value);
                    if (cursor == null) break;
                }
            }

            folder.Name = folderDto.Name.Trim();
            folder.ParentFolderId = folderDto.ParentFolderId;
            await _characterRepository.UpdateFolderAsync(folder);
            return folder.ToCharacterFolderDto();
        }

        public async Task DeleteFolder(Guid id)
        {
            var folder = await _characterRepository.FetchFolderByIdAsync(id);
            if (folder == null)
                throw new AppException("Dossier introuvable.", 404);

            // Cascade DB : sous-dossiers supprimés, personnages remis hors dossier (SetNull)
            await _characterRepository.DeleteFolderAsync(folder);
        }
    }
}
