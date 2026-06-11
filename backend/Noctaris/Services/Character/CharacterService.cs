using AutoMapper;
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

        public CharacterService(ICharacterRepository characterRepository, IUserRepository userRepository, ICampaignRepository campaignRepository, IWorldRepository worldRepository, ICharacterTypeRepository characterTypeRepository, ITokenRepository tokenRepository, IMediaRepository mediaRepository, IMapper mapper, IRealtimeNotifier realtime, GameSystemRegistry gameSystemRegistry)
        {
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

        public async Task<CharacterDto> FetchCharacterById(Guid id)
        {
            try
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
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de récupérer la personnage", ex);
            }
        }

        public async Task<CharacterDto> CreateCharacter(CharacterDto characterDto, string originClientId)
        {
            try
            {
                var character = new Character
                {
                    Name = characterDto.Name
                };

                // --- Vérifie le type ---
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
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de créer le personnage.", ex);
            }
        }


        public async Task<ICollection<CharacterDto>> FetchAllByIdUser(Guid id)
        {
            try
            {
                var characters = await _characterRepository.FetchAllByIdUserAsync(id);
                return _mapper.Map<ICollection<CharacterDto>>(characters);
            }
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de récupérer les personnages.", ex);
            }
        }
        public async Task UpdateCharacter(CharacterDto characterDto,string originClientId)
        {
            try
            {
                if (characterDto.Id == Guid.Empty)
                    throw new AppException("L'id doit être fourni");

                var character = await _characterRepository.FetchCharacterByIdAsync(characterDto.Id);
                if (character == null)
                    throw new AppException("Personnage introuvable.", 404);

                // --- Validation du propriétaire ---
                if (characterDto.Owner != null)
                {
                    var isPlayerInCampaign = await _campaignRepository.GetUserRoleAsync(character.Campaign.Id, characterDto.Owner.Id);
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
                character.Name = characterDto.Name;
                character.IsLore = characterDto.IsLore;
                character.HideNameForPlayers = characterDto.HideNameForPlayers;

                // --- Dossier d'organisation ---
                if (characterDto.FolderId.HasValue)
                {
                    var folder = await _characterRepository.FetchFolderByIdAsync(characterDto.FolderId.Value);
                    if (folder == null || folder.CampaignId != character.Campaign.Id)
                        throw new AppException("Dossier introuvable dans cette campagne.", 404);
                }
                character.FolderId = characterDto.FolderId;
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
                if(originClientId != null)
                {
                    CharacterDto updatedCharacter = _mapper.Map<CharacterDto>(character);
                    await _realtime.BroadcastCharacterUpdated(character.Campaign.Id.ToString(), updatedCharacter, originClientId);
                }

            }
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de mettre à jour le personnage.", ex);
            }
        }

        public async Task DeleteCharacter(Guid id,Guid userId, string originClientId)
        {
            try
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
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de récupérer les personnages.", ex);
            }
        }
        // ─── Dossiers de personnages ───────────────────────────────

        public async Task<ICollection<CharacterFolderDto>> FetchFoldersByCampaign(Guid campaignId)
        {
            try
            {
                var folders = await _characterRepository.FetchFoldersByCampaignAsync(campaignId);
                return _mapper.Map<ICollection<CharacterFolderDto>>(folders);
            }
            catch (AppException) { throw; }
            catch (Exception ex) { throw new Exception("Impossible de récupérer les dossiers de personnages.", ex); }
        }

        public async Task<CharacterFolderDto> CreateFolder(CharacterFolderDto folderDto)
        {
            try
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
            catch (AppException) { throw; }
            catch (Exception ex) { throw new Exception("Impossible de créer le dossier.", ex); }
        }

        public async Task<CharacterFolderDto> UpdateFolder(CharacterFolderDto folderDto)
        {
            try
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
            catch (AppException) { throw; }
            catch (Exception ex) { throw new Exception("Impossible de mettre à jour le dossier.", ex); }
        }

        public async Task DeleteFolder(Guid id)
        {
            try
            {
                var folder = await _characterRepository.FetchFolderByIdAsync(id);
                if (folder == null)
                    throw new AppException("Dossier introuvable.", 404);

                // Cascade DB : sous-dossiers supprimés, personnages remis hors dossier (SetNull)
                await _characterRepository.DeleteFolderAsync(folder);
            }
            catch (AppException) { throw; }
            catch (Exception ex) { throw new Exception("Impossible de supprimer le dossier.", ex); }
        }

        public async Task<ICollection<CharacterDto>> FetchLoreByWorldAsync(Guid worldId)
        {
            try
            {
                var characters = await _characterRepository.FetchLoreByWorldAsync(worldId);
                return _mapper.Map<ICollection<CharacterDto>>(characters);
            }
            catch (AppException) { throw; }
            catch (Exception ex) { throw new Exception("Impossible de récupérer les personnages lore.", ex); }
        }

        public async Task<ICollection<CharacterDto>> FetchAllByWorldAsync(Guid worldId)
        {
            try
            {
                var characters = await _characterRepository.FetchAllByWorldAsync(worldId);
                return _mapper.Map<ICollection<CharacterDto>>(characters);
            }
            catch (AppException) { throw; }
            catch (Exception ex) { throw new Exception("Impossible de récupérer les personnages du monde.", ex); }
        }

        public async Task<CharacterDto> UpdateSheet(Guid characterId, string patchJson, Guid userId, string? originClientId)
        {
            try
            {
                var character = await _characterRepository.FetchCharacterByIdAsync(characterId);
                if (character == null)
                    throw new AppException("Personnage introuvable.", 404);

                var campaign = await _campaignRepository.FetchCampaignByIdAsync(character.Campaign.Id);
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
                }

                var gameSystem = _gameSystemRegistry.Get(campaign.GameSystemKey);
                character.SheetData = gameSystem.ComputeSheet(character.SheetData, patchJson);
                character.UpdatedAt = DateTime.UtcNow;

                await _characterRepository.UpdateCharacterAsync(character);

                CharacterDto dto = _mapper.Map<CharacterDto>(character);
                if (originClientId != null)
                    await _realtime.BroadcastCharacterUpdated(campaign.Id.ToString(), dto, originClientId);

                return dto;
            }
            catch (AppException) { throw; }
            catch (Exception ex) { throw new Exception("Impossible de mettre à jour la fiche.", ex); }
        }

        public async Task<ICollection<MediaFileDto>> GetWardrobeImages(Guid characterId)
        {
            try
            {
                var character = await _characterRepository.FetchCharacterByIdAsync(characterId);
                if (character == null) throw new AppException("Personnage introuvable.", 404);
                if (character.WardrobeFolderId == null) return new List<MediaFileDto>();
                var files = await _mediaRepository.FetchFilesByFolderIdAsync(character.WardrobeFolderId.Value);
                return _mapper.Map<ICollection<MediaFileDto>>(files);
            }
            catch (AppException) { throw; }
            catch (Exception ex) { throw new Exception("Impossible de récupérer les images de garde-robe.", ex); }
        }

        public async Task<CharacterDto> SetWardrobeSkin(Guid characterId, Guid mediaFileId, string? originClientId)
        {
            try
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
            catch (AppException) { throw; }
            catch (Exception ex) { throw new Exception("Impossible de mettre à jour le skin.", ex); }
        }

        public async Task<ICollection<CharacterDto>> FetchAllByIdCampaign(Guid idCampaign)
        {
            try
            {
                var campaign = await _campaignRepository.FetchCampaignByIdAsync(idCampaign);
                if (campaign == null)
                {
                    throw new AppException("La campagne n'existe pas", 404);
                }
                ICollection<Character> persos = await _characterRepository.FetchAllByCampaignIdAsync(idCampaign);
                return _mapper.Map<ICollection<CharacterDto>>(persos);
            }
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de récupérer les personnages de la campagne.", ex);
            }
        }
    }
}
