using AutoMapper;
using Noctaris.DTOs.World;
using Noctaris.Entities;
using Noctaris.Exceptions;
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
        private readonly ICharacterTypeRepository _characterTypeRepository;
        private readonly ITokenRepository _tokenRepository;
        private readonly IMediaRepository _mediaRepository;
        private readonly IRealtimeNotifier _realtime;

        public CharacterService(ICharacterRepository characterRepository,IUserRepository userRepository,ICampaignRepository campaignRepository,ICharacterTypeRepository characterTypeRepository,ITokenRepository tokenRepository,IMediaRepository mediaRepository, IMapper mapper,IRealtimeNotifier realtime)
        {
            _mapper = mapper;
            _characterRepository = characterRepository;
            _userRepository = userRepository;
            _campaignRepository = campaignRepository;
            _characterTypeRepository = characterTypeRepository;
            _tokenRepository = tokenRepository;
            _mediaRepository = mediaRepository;
            _realtime = realtime;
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
                character.Inventory = characterDto.Inventory ?? string.Empty;
                character.MediaFileId = characterDto.MediaFileId;
                character.TokenMediaFileId = characterDto.TokenMediaFileId;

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
