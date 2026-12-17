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

        private readonly ICharacterViewResolver _views;

        public CharacterService(ICharacterRepository characterRepository, IUserRepository userRepository, ICampaignRepository campaignRepository, IWorldRepository worldRepository, ICharacterTypeRepository characterTypeRepository, ITokenRepository tokenRepository, IMediaRepository mediaRepository, IMapper mapper, IRealtimeNotifier realtime, GameSystemRegistry gameSystemRegistry, IInventoryService inventoryService, ICharacterViewResolver views)
        {
            _views = views;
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
            CharacterDto characterDto = _mapper.Map<CharacterDto>(character);
            await _views.ApplyAsync([characterDto], campaignId ?? character.Campaign.Id);
            return characterDto;
        }

        /// <summary>
        /// Sends the character to each campaign as that campaign sees it (its version, its Actors
        /// folder). Also invalidates their stage snapshots (BroadcastCharacterUpdated does).
        /// </summary>
        private async Task BroadcastUpdatedAsync(Character character, IEnumerable<Guid> campaignIds, string? originClientId)
        {
            foreach (var campaignId in campaignIds.Distinct())
            {
                var dto = _mapper.Map<CharacterDto>(character);
                await _views.ApplyAsync([dto], campaignId);
                await _realtime.BroadcastCharacterUpdated(campaignId.ToString(), dto, originClientId ?? string.Empty);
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
            CharacterDto chDto = _mapper.Map<CharacterDto>(character);
            await _realtime.BroadcastCharacterCreated(characterCreated.Campaign.Id.ToString(), chDto, originClientId);
            return chDto;
        }


        public async Task<ICollection<CharacterDto>> FetchAllByIdUser(Guid id)
        {
            var characters = await _characterRepository.FetchAllByIdUserAsync(id);
            var dtos = _mapper.Map<List<CharacterDto>>(characters);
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
            await BroadcastUpdatedAsync(character, await _characterRepository.FetchCampaignIdsAsync(character.Id), originClientId);
        }

        /// <summary>
        /// Lié → non lié : chaque token reçoit une copie de la fiche actuelle.
        /// Non lié → lié : les fiches des tokens sont abandonnées au profit de celle du perso.
        /// Seulement les jetons des campagnes qui utilisent cette version du personnage.
        /// </summary>
        private async Task ApplySheetLinkToTokens(CharacterVersion version)
        {
            var v = version.Fields;
            var tokens = new List<Token>();
            foreach (var campaignId in await _views.CampaignIdsAsync(version))
                tokens.AddRange(await _tokenRepository.FetchAllTokenByCharacterIdAsync(version.Character.Id, campaignId));
            foreach (var token in tokens)
            {
                var next = v.TokensShareSheet ? null : (token.SheetData ?? v.SheetData);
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
            // Deleted everywhere: every campaign it takes part in is told (read before the rows go).
            var campaignIds = await _characterRepository.FetchCampaignIdsAsync(id);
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
            foreach (var campaignId in campaignIds)
                await _realtime.BroadcastCharacterDeleted(campaignId.ToString(), character.Id.ToString(), originClientId);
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
            var version = await _views.ForCampaignAsync(character, contextId);
            Token? token = null;
            if (tokenId.HasValue && !version.Fields.TokensShareSheet)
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
            // The sheet this campaign uses: its copy when it turned the sync off, else the character's.
            var version = await _views.ForCampaignAsync(character, campaignId);
            var v = version.Fields;
            if (v.TokensShareSheet) token = null;

            if (token != null)
            {
                // Copie absente (token posé avant le passage en non lié) : on part de la fiche du perso.
                token.SheetData = gameSystem.ComputeSheet(token.SheetData ?? v.SheetData, patchJson);
                token.UpdatedAt = DateTime.UtcNow;
                await _tokenRepository.UpdateTokenAsync(token);

                // Always broadcast: it also invalidates the stage snapshot cache (a caller without
                // X-Client-Id used to leave other clients and the cache with the old sheet).
                await _realtime.BroadcastTokenSheetUpdated(token.StageId.ToString(), token.Id.ToString(), token.SheetData, originClientId ?? string.Empty);

                return new SheetUpdateResultDto { CharacterId = character.Id, TokenId = token.Id, SheetData = token.SheetData };
            }

            v.SheetData = gameSystem.ComputeSheet(v.SheetData, patchJson);
            character.UpdatedAt = DateTime.UtcNow;

            await _views.SaveAsync(version);
            if (version.Link != null) await _characterRepository.UpdateCharacterAsync(character);

            // Every campaign that reads this sheet (one copy, or the origin and the synced ones).
            await BroadcastUpdatedAsync(character, await _views.CampaignIdsAsync(version), originClientId);

            return new SheetUpdateResultDto { CharacterId = character.Id, SheetData = v.SheetData };
        }

        public async Task<ICollection<MediaFileDto>> GetWardrobeImages(Guid characterId, Guid campaignId)
        {
            var character = await _characterRepository.FetchCharacterByIdAsync(characterId);
            if (character == null) throw new AppException("Personnage introuvable.", 404);
            var folderId = (await _views.ForCampaignAsync(character, campaignId)).Fields.WardrobeFolderId;
            if (folderId == null) return new List<MediaFileDto>();
            var files = await _mediaRepository.FetchFilesByFolderIdAsync(folderId.Value);
            return _mapper.Map<ICollection<MediaFileDto>>(files);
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
            await BroadcastUpdatedAsync(character, await _views.CampaignIdsAsync(version), originClientId);
            var dto = _mapper.Map<CharacterDto>(character);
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
            await BroadcastUpdatedAsync(character, await _views.CampaignIdsAsync(version), originClientId);
            var dto = _mapper.Map<CharacterDto>(character);
            await _views.ApplyAsync([dto], campaignId);
            return dto;
        }

        public async Task<CharacterDto> SetSyncAsync(Guid characterId, Guid campaignId, bool isSynced, string? originClientId)
        {
            var character = await _characterRepository.FetchCharacterByIdAsync(characterId)
                ?? throw new AppException("Personnage introuvable.", 404);
            if (character.Campaign.Id == campaignId)
                throw new AppException("La campagne d'origine porte la version de référence du personnage.", 400);
            var link = await _characterRepository.FetchLinkAsync(characterId, campaignId)
                ?? throw new AppException("Le personnage ne fait pas partie de cette campagne.", 400);

            if (link.IsSynced != isSynced)
            {
                if (!isSynced)
                {
                    // Turned off: this campaign starts from a copy of the reference version.
                    CharacterSplitFields.Copy(character, link);
                    link.IsSynced = false;
                    await _characterRepository.UpdateLinkAsync(link);
                    await _inventoryService.CopyReferenceToLinkAsync(character, link);
                }
                else
                {
                    // Turned back on: this campaign's copy and items are dropped, its tokens follow
                    // the reference version's modes again.
                    link.IsSynced = true;
                    await _characterRepository.UpdateLinkAsync(link);
                    await _inventoryService.DropLinkItemsAsync(link);
                    await ApplyModesToCampaignTokensAsync(character, campaignId);
                }
            }

            var dto = _mapper.Map<CharacterDto>(character);
            await _views.ApplyAsync([dto], campaignId);
            await _realtime.BroadcastCharacterUpdated(campaignId.ToString(), dto, originClientId ?? string.Empty);
            return dto;
        }

        /// <summary>After a re-sync: the campaign's tokens use the reference version's sheet and inventory modes.</summary>
        private async Task ApplyModesToCampaignTokensAsync(Character character, Guid campaignId)
        {
            var tokens = await _tokenRepository.FetchAllTokenByCharacterIdAsync(character.Id, campaignId);
            foreach (var token in tokens)
            {
                var next = character.TokensShareSheet ? null : (token.SheetData ?? character.SheetData);
                if (next == token.SheetData) continue;
                token.SheetData = next;
                token.UpdatedAt = DateTime.UtcNow;
                await _tokenRepository.UpdateTokenAsync(token);
                await _realtime.BroadcastTokenSheetUpdated(token.StageId.ToString(), token.Id.ToString(), token.SheetData, string.Empty);
            }
            await _inventoryService.AlignCampaignTokensAsync(new CharacterVersion(character, null), tokens.Select(t => t.Id).ToList());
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
            // Added from another campaign: this campaign's Actors folder, and its copy when unsynced.
            await _views.ApplyAsync(dtos, idCampaign);
            return dtos;
        }
    }
}
