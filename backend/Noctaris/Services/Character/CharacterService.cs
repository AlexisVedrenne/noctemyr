using Noctaris.Mappers;
using Noctaris.DTOs.Media;
using Noctaris.DTOs.World;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Repositories.CharacterRepo;
using Noctaris.Repositories.UserRepo;
using Noctaris.Repositories.CampaignRepo;
using Noctaris.Repositories.CharacterTypeRepo;
using Noctaris.Services.Realtime;
using Noctaris.Repositories.TokenRepo;
using Noctaris.Repositories.MediaRepo;
using Noctaris.Services.InventoryService;
using Noctaris.Services.MediaService;

namespace Noctaris.Services.CharacterService
{
    public class CharacterService : ICharacterService
    {
        private readonly ICharacterRepository _characterRepository;
        private readonly IUserRepository _userRepository;
        private readonly ICampaignRepository _campaignRepository;
        private readonly ICharacterTypeRepository _characterTypeRepository;
        private readonly ITokenRepository _tokenRepository;
        private readonly IMediaRepository _mediaRepository;
        private readonly IRealtimeNotifier _realtime;
        private readonly IInventoryService _inventoryService;

        private readonly ICharacterViewResolver _views;
        private readonly CharacterBroadcaster _broadcaster;
        private readonly IMediaCleanup _mediaCleanup;

        public CharacterService(ICharacterRepository characterRepository, IUserRepository userRepository, ICampaignRepository campaignRepository, ICharacterTypeRepository characterTypeRepository, ITokenRepository tokenRepository, IMediaRepository mediaRepository, IRealtimeNotifier realtime, IInventoryService inventoryService, ICharacterViewResolver views, CharacterBroadcaster broadcaster, IMediaCleanup mediaCleanup)
        {
            _mediaCleanup = mediaCleanup;
            _views = views;
            _broadcaster = broadcaster;
            _inventoryService = inventoryService;
            _characterRepository = characterRepository;
            _userRepository = userRepository;
            _campaignRepository = campaignRepository;
            _characterTypeRepository = characterTypeRepository;
            _tokenRepository = tokenRepository;
            _mediaRepository = mediaRepository;
            _realtime = realtime;
        }

        /// <summary>
        /// A character's type must be one of the campaign's: the types of its world's owner (each account
        /// has its own). Its current type is always kept, whoever owns it (converted data, shared character).
        /// </summary>
        private async Task EnsureCampaignTypeAsync(CharacterType characterType, Guid campaignId, Guid? currentTypeId)
        {
            if (characterType.Id == currentTypeId) return;
            var owner = await _campaignRepository.GetWorldOwnerAsync(campaignId);
            if (owner == null || characterType.OwnerId != owner.Id)
                throw new AppException("Ce type n'est pas un type de cette campagne.", 400);
        }

        /// <summary>A character's name: required, trimmed, at most 100 characters.</summary>
        private static string ValidName(string? name)
        {
            var trimmed = name?.Trim() ?? string.Empty;
            if (trimmed.Length == 0 || trimmed.Length > 100)
                throw new AppException("Le nom du personnage est requis (100 caractères au plus).", 400);
            return trimmed;
        }

        public async Task<CharacterDto> FetchCharacterById(Guid id, Guid? campaignId = null)
        {
            var character = await _characterRepository.FetchCharacterByIdAsync(id)
                ?? throw new AppException("Personnage introuvable.", 404);
            CharacterDto characterDto = character.ToCharacterDto();
            await _views.ApplyAsync([characterDto], campaignId ?? character.Campaign.Id);
            return characterDto;
        }

        public async Task<CharacterDto> CreateCharacter(CharacterDto characterDto, string originClientId)
        {
            var character = new Character
            {
                Name = ValidName(characterDto.Name),
                // Known before the first message to the players: they never get the name.
                HideNameForPlayers = characterDto.HideNameForPlayers
            };

            // --- Vérifie le type ---
            if (characterDto.Type == null || characterDto.Type.Id == Guid.Empty)
                throw new AppException("Type de personnage manquant ou invalide.", 400);
            var characterType = await _characterTypeRepository.FetchCharacterTypeByIdAsync(characterDto.Type.Id);
            if (characterType == null)
                throw new AppException("Ce type n'existe pas.", 404);

            // --- Vérifie la campagne ---
            var campaign = await _campaignRepository.FetchCampaignByIdAsync(characterDto.Campaign.Id);
            if (campaign == null)
                throw new AppException("Cette campagne n'existe pas.", 404);
            await EnsureCampaignTypeAsync(characterType, campaign.Id, null);

            character.Type = characterType;
            character.Campaign = campaign;

            // --- Gestion optionnelle du Owner ---
            if (characterDto.Owner != null && characterDto.Owner.Id != Guid.Empty)
            {
                var isPlayerInCampaign = await _campaignRepository.GetUserRoleAsync(campaign.Id, characterDto.Owner.Id);
                if (isPlayerInCampaign == null)
                    throw new AppException("Ce joueur n'est pas dans la campagne.", 404);

                var owner = await _userRepository.GetByIdAsync(characterDto.Owner.Id);
                if (owner == null)
                    throw new AppException("Cet utilisateur n'existe pas.", 404);

                character.Owner = owner;
            }
            else
            {
                character.Owner = null; // aucun joueur associé
            }

            // --- Dossier Acteurs facultatif (un dossier de cette campagne) ---
            if (characterDto.FolderId.HasValue)
            {
                var folder = await _characterRepository.FetchFolderByIdAsync(characterDto.FolderId.Value);
                if (folder == null || folder.CampaignId != campaign.Id)
                    throw new AppException("Dossier introuvable dans cette campagne.", 404);
                character.FolderId = folder.Id;
            }

            // --- Création ---
            Character characterCreated = await _characterRepository.CreateCharacterAsync(character);
            CharacterDto chDto = character.ToCharacterDto();
            await _realtime.BroadcastCharacterCreated(characterCreated.Campaign.Id.ToString(), chDto, originClientId);
            return chDto;
        }

        public async Task<ICollection<CharacterDto>> FetchAllByIdUser(Guid id)
        {
            var characters = await _characterRepository.FetchAllByIdUserAsync(id);
            var dtos = characters.ToCharacterDtos();
            // A shared character is listed once, with every campaign it takes part in.
            var campaigns = await _characterRepository.FetchCampaignsOfAsync(dtos.Select(d => d.Id));
            foreach (var dto in dtos)
                if (campaigns.TryGetValue(dto.Id, out var of))
                    dto.Campaigns = of.Select(c => new CharacterCampaignDto { Id = c.Id, Name = c.Name, IsOrigin = c.IsOrigin }).ToList();
            return dtos;
        }
        public async Task UpdateCharacter(CharacterDto characterDto, Guid campaignId, string originClientId)
        {
            if (characterDto.Id == Guid.Empty)
                throw new AppException("L'id doit être fourni");

            var character = await _characterRepository.FetchCharacterByIdAsync(characterDto.Id);
            if (character == null)
                throw new AppException("Personnage introuvable.", 404);

            var hadPlayer = character.Owner != null;
            // --- Validation du propriétaire ---
            if (characterDto.Owner != null)
            {
                var isPlayerInCampaign = await _campaignRepository.GetUserRoleAsync(campaignId, characterDto.Owner.Id);
                if (isPlayerInCampaign == null)
                    throw new AppException("Ce joueur n'est pas dans la campagne.", 404);

                var owner = await _userRepository.GetByIdAsync(characterDto.Owner.Id);
                if (owner == null)
                    throw new AppException("Cet utilisateur n'existe pas.", 404);

                character.Owner = owner;
            }
            else
            {
                character.Owner = null;
            }

            // --- Validation du type ---
            if (characterDto.Type == null || characterDto.Type.Id == Guid.Empty)
                throw new AppException("Type de personnage manquant ou invalide.", 400);

            var characterType = await _characterTypeRepository.FetchCharacterTypeByIdAsync(characterDto.Type.Id);
            if (characterType == null)
                throw new AppException("Ce type de personnage n'existe pas.", 404);
            await EnsureCampaignTypeAsync(characterType, campaignId, character.Type?.Id);

            character.Type = characterType;

            // --- Champs communs à toutes les campagnes (identité, lore) ---
            character.Name = ValidName(characterDto.Name);
            character.IsLore = characterDto.IsLore;

            // --- Dossier d'organisation (celui de la campagne d'où l'on modifie) ---
            if (characterDto.FolderId.HasValue)
            {
                var folder = await _characterRepository.FetchFolderByIdAsync(characterDto.FolderId.Value);
                if (folder == null || folder.CampaignId != campaignId)
                    throw new AppException("Dossier introuvable dans cette campagne.", 404);
            }
            CampaignCharacter? link = null;
            if (campaignId == character.Campaign.Id)
                character.FolderId = characterDto.FolderId;
            else
            {
                link = await _characterRepository.FetchLinkAsync(character.Id, campaignId)
                    ?? throw new AppException("Le personnage ne fait pas partie de cette campagne.", 400);
                link.FolderId = characterDto.FolderId;
            }
            character.Inventory = characterDto.Inventory ?? string.Empty;
            character.MediaFileId = characterDto.MediaFileId;

            // --- Champs séparables : la version qu'utilise cette campagne (copie si synchro coupée) ---
            var version = await _views.ForCampaignAsync(character, campaignId);
            var v = version.Fields;
            v.HideNameForPlayers = characterDto.HideNameForPlayers;
            var bossChanged = v.IsBoss != characterDto.IsBoss;
            v.IsBoss = characterDto.IsBoss;
            var sheetLinkChanged = characterDto.TokensShareSheet.HasValue
                && characterDto.TokensShareSheet.Value != v.TokensShareSheet;
            if (sheetLinkChanged)
                v.TokensShareSheet = characterDto.TokensShareSheet!.Value;
            var inventoryLinkChanged = characterDto.TokensShareInventory.HasValue
                && characterDto.TokensShareInventory.Value != v.TokensShareInventory;
            if (inventoryLinkChanged)
                v.TokensShareInventory = characterDto.TokensShareInventory!.Value;
            v.TokenMediaFileId = characterDto.TokenMediaFileId;
            v.WardrobeFolderId = characterDto.WardrobeFolderId;

            // --- Apparence du jeton ---
            v.TokenWidthCells = characterDto.TokenWidthCells;
            v.TokenHeightCells = characterDto.TokenHeightCells;
            v.TokenScaleRatio = characterDto.TokenScaleRatio;
            v.TokenOpacity = characterDto.TokenOpacity;

            // --- Vision ---
            v.VisionEnabled = characterDto.VisionEnabled;
            v.VisionRangeMeters = characterDto.VisionRangeMeters;
            v.VisionAngleDeg = characterDto.VisionAngleDeg;
            v.VisionMode = characterDto.VisionMode ?? "basic";

            // --- Lumière ---
            v.LightEnabled = characterDto.LightEnabled;
            v.LightRangeMeters = characterDto.LightRangeMeters;
            v.LightAttenuationMeters = characterDto.LightAttenuationMeters;
            v.LightAngleDeg = characterDto.LightAngleDeg;
            v.LightColorHex = characterDto.LightColorHex ?? "#ffffff";
            v.LightIntensity = characterDto.LightIntensity;
            v.LightAnimation = characterDto.LightAnimation ?? "none";
            v.LightAnimationSpeed = Math.Clamp(characterDto.LightAnimationSpeed, 0, 1);
            v.LightAnimationIntensity = Math.Clamp(characterDto.LightAnimationIntensity, 0, 1);
            v.LightVisibilityRange = characterDto.LightVisibilityRange;

            // --- Mise à jour timestamp ---
            character.UpdatedAt = DateTime.UtcNow;

            await _characterRepository.UpdateCharacterAsync(character);
            if (link != null)
                await _characterRepository.UpdateLinkAsync(link);
            if (version.Link != null && version.Link != link)
                await _characterRepository.UpdateLinkAsync(version.Link);
            if (sheetLinkChanged)
                await ApplySheetLinkToTokens(version);
            if (inventoryLinkChanged)
                await _inventoryService.ApplyShareModeAsync(version);
            // Identity and lore changed for every campaign; each gets its own version.
            await _broadcaster.SendUpdatedAsync(character, await _characterRepository.FetchCampaignIdsAsync(character.Id), originClientId);
            if (bossChanged || hadPlayer != (character.Owner != null)) await ResendTokenSheetsAsync(character);
        }

        /// <summary>
        /// Lié → non lié : chaque token reçoit une copie de la fiche actuelle.
        /// Non lié → lié : les fiches des tokens sont abandonnées au profit de celle du perso.
        /// Seulement les jetons des campagnes qui utilisent cette version du personnage.
        /// </summary>
        private async Task ApplySheetLinkToTokens(CharacterVersion version)
        {
            var v = version.Fields;
            var tokens = new List<(Guid CampaignId, Token Token)>();
            foreach (var campaignId in await _views.CampaignIdsAsync(version))
                tokens.AddRange((await _tokenRepository.FetchAllTokenByCharacterIdAsync(version.Character.Id, campaignId)).Select(t => (campaignId, t)));
            foreach (var (campaignId, token) in tokens)
            {
                var next = v.TokensShareSheet ? null : (token.SheetData ?? v.SheetData);
                if (next == token.SheetData) continue;
                token.SheetData = next;
                token.UpdatedAt = DateTime.UtcNow;
                await _tokenRepository.UpdateTokenAsync(token);
                // Server-side effect: no origin, so the author's client applies it too.
                await _realtime.BroadcastTokenSheetUpdated(campaignId, token, version, string.Empty);
            }
        }

        /// <summary>
        /// The character was given to a player, taken back, or became a boss: what the players get of its
        /// tokens' own sheets changes (the character's own sheet goes with CharacterUpdated).
        /// </summary>
        private async Task ResendTokenSheetsAsync(Character character)
        {
            foreach (var campaignId in await _characterRepository.FetchCampaignIdsAsync(character.Id))
            {
                var version = await _views.ForCampaignAsync(character, campaignId);
                foreach (var token in (await _tokenRepository.FetchAllTokenByCharacterIdAsync(character.Id, campaignId)).Where(t => t.SheetData != null))
                    await _realtime.BroadcastTokenSheetUpdated(campaignId, token, version, string.Empty);
            }
        }

        public async Task DeleteCharacter(Guid id,Guid userId, string originClientId)
        {
            if (id == Guid.Empty)
            {
                throw new AppException("L'id doit être fourni");
            }
            var character = await _characterRepository.FetchCharacterByIdAsync(id);
            if(character == null)
            {
                throw new AppException("Personnage introuvable.", 404);
            }
            // Deleted everywhere: every campaign it takes part in is told (read before the rows go).
            var campaignIds = await _characterRepository.FetchCampaignIdsAsync(id);
            await _mediaCleanup.DeleteWithMediaAsync(id, () => _characterRepository.DeleteCharacterAsync(id));
            var tokens = await _tokenRepository.FetchAllTokenByCharacterIdAsync(id);
            foreach (var token in tokens)
            {
                await _tokenRepository.DeleteTokenAsync(token);
            }
            foreach (var campaignId in campaignIds)
                await _realtime.BroadcastCharacterDeleted(campaignId.ToString(), character.Id.ToString(), originClientId);
        }

        public async Task<ICollection<CharacterDto>> FetchLoreByWorldAsync(Guid worldId)
        {
            var characters = await _characterRepository.FetchLoreByWorldAsync(worldId);
            return characters.ToCharacterDtos();
        }

        public async Task<ICollection<CharacterDto>> FetchAllByWorldAsync(Guid worldId)
        {
            var characters = await _characterRepository.FetchAllByWorldAsync(worldId);
            return characters.ToCharacterDtos();
        }

        public async Task<ICollection<MediaFileDto>> GetWardrobeImages(Guid characterId, Guid campaignId)
        {
            var character = await _characterRepository.FetchCharacterByIdAsync(characterId);
            if (character == null) throw new AppException("Personnage introuvable.", 404);
            var folderId = (await _views.ForCampaignAsync(character, campaignId)).Fields.WardrobeFolderId;
            if (folderId == null) return new List<MediaFileDto>();
            var files = await _mediaRepository.FetchFilesByFolderIdAsync(folderId.Value);
            return files.ToMediaFileDtos();
        }

        public async Task<CharacterDto> SetWardrobeSkin(Guid characterId, Guid mediaFileId, Guid campaignId, string? originClientId)
        {
            var character = await _characterRepository.FetchCharacterByIdAsync(characterId);
            if (character == null) throw new AppException("Personnage introuvable.", 404);
            var version = await _views.ForCampaignAsync(character, campaignId);
            version.Fields.TokenMediaFileId = mediaFileId;
            character.UpdatedAt = DateTime.UtcNow;
            await _views.SaveAsync(version);
            if (version.Link != null) await _characterRepository.UpdateCharacterAsync(character);
            await _broadcaster.SendUpdatedAsync(character, await _views.CampaignIdsAsync(version), originClientId);
            var dto = character.ToCharacterDto();
            await _views.ApplyAsync([dto], campaignId);
            return dto;
        }

        public async Task<CharacterDto> SetLightEnabledAsync(Guid characterId, bool enabled, Guid campaignId, string? originClientId)
        {
            var character = await _characterRepository.FetchCharacterByIdAsync(characterId)
                ?? throw new AppException("Personnage introuvable.", 404);
            var version = await _views.ForCampaignAsync(character, campaignId);
            version.Fields.LightEnabled = enabled;
            character.UpdatedAt = DateTime.UtcNow;
            await _views.SaveAsync(version);
            if (version.Link != null) await _characterRepository.UpdateCharacterAsync(character);
            await _broadcaster.SendUpdatedAsync(character, await _views.CampaignIdsAsync(version), originClientId);
            var dto = character.ToCharacterDto();
            await _views.ApplyAsync([dto], campaignId);
            return dto;
        }

        public async Task<ICollection<CharacterDto>> FetchAllByIdCampaign(Guid idCampaign)
        {
            var campaign = await _campaignRepository.FetchCampaignByIdAsync(idCampaign);
            if (campaign == null)
            {
                throw new AppException("La campagne n'existe pas", 404);
            }
            ICollection<Character> persos = await _characterRepository.FetchAllByCampaignIdAsync(idCampaign);
            var dtos = persos.ToCharacterDtos();
            // Added from another campaign: this campaign's Actors folder, and its copy when unsynced.
            await _views.ApplyAsync(dtos, idCampaign);
            return dtos;
        }
    }
}
