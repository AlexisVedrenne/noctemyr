using AutoMapper;
using Noctaris.Services.Access;
using Noctaris.DTOs.GameSystem;
using Noctaris.DTOs.Media;
using Noctaris.DTOs.World;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.GameSystems;
using Noctaris.Helpers;
using Noctaris.Repositories.WorldRepo;
using Noctaris.Repositories.CharacterRepo;
using Noctaris.Repositories.UserRepo;
using Noctaris.Repositories.CampaignRepo;
using Noctaris.Repositories.CharacterTypeRepo;
using Noctaris.Services.Realtime;
using Noctaris.Repositories.TokenRepo;
using Noctaris.Repositories.MediaRepo;
using Noctaris.Services.InventoryService;

namespace Noctaris.Services.CharacterService
{
    public class CharacterService : ICharacterService
    {
        private readonly IMapper _mapper;
        private readonly ICharacterRepository _characterRepository;
        private readonly IUserRepository _userRepository;
        private readonly ICampaignRepository _campaignRepository;
        private readonly IWorldRepository _worldRepository;
        private readonly ICharacterTypeRepository _characterTypeRepository;
        private readonly ITokenRepository _tokenRepository;
        private readonly IMediaRepository _mediaRepository;
        private readonly IRealtimeNotifier _realtime;
        private readonly GameSystemRegistry _gameSystemRegistry;
        private readonly IInventoryService _inventoryService;

        public CharacterService(ICharacterRepository characterRepository, IUserRepository userRepository, ICampaignRepository campaignRepository, IWorldRepository worldRepository, ICharacterTypeRepository characterTypeRepository, ITokenRepository tokenRepository, IMediaRepository mediaRepository, IMapper mapper, IRealtimeNotifier realtime, GameSystemRegistry gameSystemRegistry, IInventoryService inventoryService)
        {
            _inventoryService = inventoryService;
            _mapper = mapper;
            _characterRepository = characterRepository;
            _userRepository = userRepository;
            _campaignRepository = campaignRepository;
            _worldRepository = worldRepository;
            _characterTypeRepository = characterTypeRepository;
            _tokenRepository = tokenRepository;
            _mediaRepository = mediaRepository;
            _realtime = realtime;
            _gameSystemRegistry = gameSystemRegistry;
        }

        /// <summary>A character's name: required, trimmed, at most 100 characters.</summary>
        private static string ValidName(string? name)
        {
            var trimmed = name?.Trim() ?? string.Empty;
            if (trimmed.Length == 0 || trimmed.Length > 100)
                throw new AppException("Le nom du personnage est requis (100 caractères au plus).", 400);
            return trimmed;
        }

        public async Task<CharacterDto> FetchCharacterById(Guid id)
        {
            var character = await _characterRepository.FetchCharacterByIdAsync(id);
            CharacterDto characterDto = _mapper.Map<CharacterDto>(character);
            if (characterDto !=null)
            {
                return characterDto;
            }
            else
            {
                throw new AppException("Personnage introuvable.", 404);
            }
        }

        public async Task<CharacterDto> CreateCharacter(CharacterDto characterDto, string originClientId)
        {
            var character = new Character
            {
                Name = ValidName(characterDto.Name)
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

            // --- Création ---
            Character characterCreated = await _characterRepository.CreateCharacterAsync(character);
            CharacterDto chDto = _mapper.Map<CharacterDto>(character);
            await _realtime.BroadcastCharacterCreated(characterCreated.Campaign.Id.ToString(), chDto, originClientId);
            return chDto;
        }


        public async Task<ICollection<CharacterDto>> FetchAllByIdUser(Guid id)
        {
            var characters = await _characterRepository.FetchAllByIdUserAsync(id);
            return _mapper.Map<ICollection<CharacterDto>>(characters);
        }
        public async Task UpdateCharacter(CharacterDto characterDto, Guid campaignId, string originClientId)
        {
            if (characterDto.Id == Guid.Empty)
                throw new AppException("L'id doit être fourni");

            var character = await _characterRepository.FetchCharacterByIdAsync(characterDto.Id);
            if (character == null)
                throw new AppException("Personnage introuvable.", 404);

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

            character.Type = characterType;

            // --- Assignation des champs simples ---
            character.Name = ValidName(characterDto.Name);
            character.IsLore = characterDto.IsLore;
            character.HideNameForPlayers = characterDto.HideNameForPlayers;
            var sheetLinkChanged = characterDto.TokensShareSheet.HasValue
                && characterDto.TokensShareSheet.Value != character.TokensShareSheet;
            if (sheetLinkChanged)
                character.TokensShareSheet = characterDto.TokensShareSheet!.Value;
            var inventoryLinkChanged = characterDto.TokensShareInventory.HasValue
                && characterDto.TokensShareInventory.Value != character.TokensShareInventory;
            if (inventoryLinkChanged)
                character.TokensShareInventory = characterDto.TokensShareInventory!.Value;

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
            character.TokenMediaFileId = characterDto.TokenMediaFileId;
            character.WardrobeFolderId = characterDto.WardrobeFolderId;

            // --- Apparence du jeton ---
            character.TokenWidthCells = characterDto.TokenWidthCells;
            character.TokenHeightCells = characterDto.TokenHeightCells;
            character.TokenScaleRatio = characterDto.TokenScaleRatio;
            character.TokenOpacity = characterDto.TokenOpacity;

            // --- Vision ---
            character.VisionEnabled = characterDto.VisionEnabled;
            character.VisionRangeMeters = characterDto.VisionRangeMeters;
            character.VisionAngleDeg = characterDto.VisionAngleDeg;
            character.VisionMode = characterDto.VisionMode ?? "basic";

            // --- Lumière ---
            character.LightEnabled = characterDto.LightEnabled;
            character.LightRangeMeters = characterDto.LightRangeMeters;
            character.LightAttenuationMeters = characterDto.LightAttenuationMeters;
            character.LightAngleDeg = characterDto.LightAngleDeg;
            character.LightColorHex = characterDto.LightColorHex ?? "#ffffff";
            character.LightIntensity = characterDto.LightIntensity;
            character.LightAnimation = characterDto.LightAnimation ?? "none";
            character.LightVisibilityRange = characterDto.LightVisibilityRange;

            // --- Mise à jour timestamp ---
            character.UpdatedAt = DateTime.UtcNow;

            await _characterRepository.UpdateCharacterAsync(character);
            if (link != null)
                await _characterRepository.UpdateLinkAsync(link);
            if (sheetLinkChanged)
                await ApplySheetLinkToTokens(character);
            if (inventoryLinkChanged)
                await _inventoryService.ApplyShareModeAsync(character);
            if(originClientId != null)
            {
                CharacterDto updatedCharacter = _mapper.Map<CharacterDto>(character);
                await _realtime.BroadcastCharacterUpdated(character.Campaign.Id.ToString(), updatedCharacter, originClientId);
            }
        }

        /// <summary>
        /// Lié → non lié : chaque token reçoit une copie de la fiche actuelle.
        /// Non lié → lié : les fiches des tokens sont abandonnées au profit de celle du perso.
        /// </summary>
        private async Task ApplySheetLinkToTokens(Character character)
        {
            var tokens = await _tokenRepository.FetchAllTokenByCharacterIdAsync(character.Id);
            foreach (var token in tokens)
            {
                var next = character.TokensShareSheet ? null : (token.SheetData ?? character.SheetData);
                if (next == token.SheetData) continue;
                token.SheetData = next;
                token.UpdatedAt = DateTime.UtcNow;
                await _tokenRepository.UpdateTokenAsync(token);
                // Server-side effect: no origin, so the author's client applies it too.
                await _realtime.BroadcastTokenSheetUpdated(token.StageId.ToString(), token.Id.ToString(), token.SheetData, string.Empty);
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
            await _characterRepository.DeleteCharacterAsync(id);
            var tokens = await _tokenRepository.FetchAllTokenByCharacterIdAsync(id);
            foreach (var token in tokens)
            {
                await _tokenRepository.DeleteTokenAsync(token);
            }
            var folders = await _mediaRepository.FetchAllFolderByEntity(id, "Character");
            foreach(var folder in folders)
            {
                await _mediaRepository.DeleteFolderRecursiveAsync(folder.Id);
            }
            await _realtime.BroadcastCharacterDeleted(character.Campaign.Id.ToString(), character.Id.ToString(), originClientId);
        }
        // ─── Dossiers de personnages ───────────────────────────────

        public async Task<ICollection<CharacterFolderDto>> FetchFoldersByCampaign(Guid campaignId)
        {
            var folders = await _characterRepository.FetchFoldersByCampaignAsync(campaignId);
            return _mapper.Map<ICollection<CharacterFolderDto>>(folders);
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
            return _mapper.Map<CharacterFolderDto>(folder);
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
            return _mapper.Map<CharacterFolderDto>(folder);
        }

        public async Task DeleteFolder(Guid id)
        {
            var folder = await _characterRepository.FetchFolderByIdAsync(id);
            if (folder == null)
                throw new AppException("Dossier introuvable.", 404);

            // Cascade DB : sous-dossiers supprimés, personnages remis hors dossier (SetNull)
            await _characterRepository.DeleteFolderAsync(folder);
        }

        public async Task<ICollection<CharacterDto>> FetchLoreByWorldAsync(Guid worldId)
        {
            var characters = await _characterRepository.FetchLoreByWorldAsync(worldId);
            return _mapper.Map<ICollection<CharacterDto>>(characters);
        }

        public async Task<ICollection<CharacterDto>> FetchAllByWorldAsync(Guid worldId)
        {
            var characters = await _characterRepository.FetchAllByWorldAsync(worldId);
            return _mapper.Map<ICollection<CharacterDto>>(characters);
        }

        public async Task<SheetUpdateResultDto> UpdateSheet(Guid characterId, Guid? tokenId, Guid? campaignId, string patchJson, Guid userId, string? originClientId)
        {
            var character = await _characterRepository.FetchCharacterByIdAsync(characterId);
            if (character == null)
                throw new AppException("Personnage introuvable.", 404);

            // Campagne de l'action : ses réglages et son statut s'appliquent (perso partagé).
            var contextId = campaignId ?? character.Campaign.Id;
            if (!await _characterRepository.ExistsInCampaignAsync(character.Id, contextId))
                throw new AppException("Le personnage ne fait pas partie de cette campagne.", 400);

            // Token ciblé : seulement s'il appartient bien à ce personnage et à cette campagne. Ignoré
            // si le perso partage sa fiche (les clients envoient toujours le tokenId quand ils en ont un).
            Token? token = null;
            if (tokenId.HasValue && !character.TokensShareSheet)
            {
                token = await _tokenRepository.FetchTokenInCampaignAsync(tokenId.Value, contextId);
                if (token == null || token.Character?.Id != character.Id)
                    throw new AppException("Token introuvable pour ce personnage.", 404);
            }

            var campaign = await _campaignRepository.FetchCampaignByIdAsync(contextId);
            if (campaign == null)
                throw new AppException("Campagne introuvable.", 404);

            var world = await _worldRepository.FetchWorldByIdAsync(campaign.WorldId);
            var isMj = world?.Owner?.Id == userId ||
                       (await _campaignRepository.GetUserRoleAsync(campaign.Id, userId))?.Name == CampaignRole.GameMaster;

            if (!isMj)
            {
                if (character.Owner?.Id != userId)
                    throw new AppException("Vous ne pouvez pas modifier la fiche d'un personnage qui ne vous appartient pas.", 403);

                var settings = CampaignSettingsHelper.Parse(campaign.SettingsJson);
                if (!settings.Permissions.PlayersCanEditCharacters)
                    throw new AppException("La modification des fiches personnages est désactivée pour les joueurs.", 403);

                CampaignPlayState.EnsurePlayerCanAct(campaign.Status, PlayerActionScope.Character);
            }

            return await ApplySheetPatchAsync(character, token, campaign.Id, campaign.GameSystemKey, patchJson, originClientId);
        }

        public async Task<SheetUpdateResultDto> ApplySheetPatchAsync(Character character, Token? token, Guid campaignId, string gameSystemKey, string patchJson, string? originClientId)
        {
            var gameSystem = _gameSystemRegistry.Get(gameSystemKey);
            if (character.TokensShareSheet) token = null;

            if (token != null)
            {
                // Copie absente (token posé avant le passage en non lié) : on part de la fiche du perso.
                token.SheetData = gameSystem.ComputeSheet(token.SheetData ?? character.SheetData, patchJson);
                token.UpdatedAt = DateTime.UtcNow;
                await _tokenRepository.UpdateTokenAsync(token);

                // Always broadcast: it also invalidates the stage snapshot cache (a caller without
                // X-Client-Id used to leave other clients and the cache with the old sheet).
                await _realtime.BroadcastTokenSheetUpdated(token.StageId.ToString(), token.Id.ToString(), token.SheetData, originClientId ?? string.Empty);

                return new SheetUpdateResultDto { CharacterId = character.Id, TokenId = token.Id, SheetData = token.SheetData };
            }

            character.SheetData = gameSystem.ComputeSheet(character.SheetData, patchJson);
            character.UpdatedAt = DateTime.UtcNow;

            await _characterRepository.UpdateCharacterAsync(character);

            CharacterDto dto = _mapper.Map<CharacterDto>(character);
            await _realtime.BroadcastCharacterUpdated(campaignId.ToString(), dto, originClientId ?? string.Empty);

            return new SheetUpdateResultDto { CharacterId = character.Id, SheetData = character.SheetData };
        }

        public async Task<ICollection<MediaFileDto>> GetWardrobeImages(Guid characterId)
        {
            var character = await _characterRepository.FetchCharacterByIdAsync(characterId);
            if (character == null) throw new AppException("Personnage introuvable.", 404);
            if (character.WardrobeFolderId == null) return new List<MediaFileDto>();
            var files = await _mediaRepository.FetchFilesByFolderIdAsync(character.WardrobeFolderId.Value);
            return _mapper.Map<ICollection<MediaFileDto>>(files);
        }

        public async Task<CharacterDto> SetWardrobeSkin(Guid characterId, Guid mediaFileId, string? originClientId)
        {
            var character = await _characterRepository.FetchCharacterByIdAsync(characterId);
            if (character == null) throw new AppException("Personnage introuvable.", 404);
            character.TokenMediaFileId = mediaFileId;
            character.UpdatedAt = DateTime.UtcNow;
            await _characterRepository.UpdateCharacterAsync(character);
            var dto = _mapper.Map<CharacterDto>(character);
            if (originClientId != null)
                await _realtime.BroadcastCharacterUpdated(character.Campaign.Id.ToString(), dto, originClientId);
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
            var dtos = _mapper.Map<List<CharacterDto>>(persos);
            // A character added from another campaign sits in this campaign's own Actors folder.
            var links = await _characterRepository.FetchLinksByCampaignAsync(idCampaign);
            foreach (var dto in dtos)
            {
                if (links.TryGetValue(dto.Id, out var link))
                    dto.FolderId = link.FolderId;
            }
            return dtos;
        }
    }
}
