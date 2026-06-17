using AutoMapper;
using Noctaris.DTOs.Map;
using Noctaris.DTOs.Token;
using Noctaris.Exceptions;
using Noctaris.Repositories.CampaignRepo;
using Noctaris.Repositories.CharacterRepo;
using Noctaris.Repositories.MapRepo;
using Noctaris.Repositories.TokenRepo;
using Noctaris.Entities;
using Noctaris.Services.Realtime;

namespace Noctaris.Services.TokenService
{
    public class TokenService:ITokenService
    {
        private readonly ITokenRepository _tokenRepository;
        private readonly ICharacterRepository _characterRepository;
        private readonly IMapRepository _mapRepository;
        private readonly ICampaignRepository _campaignRepository;
        private readonly IMapper _mapper;
        private readonly IRealtimeNotifier _realtime;

        public TokenService(ITokenRepository tokenRepository, IMapper mapper, ICharacterRepository characterRepository, IMapRepository mapRepository, ICampaignRepository campaignRepository, IRealtimeNotifier realtime)
        {
            _tokenRepository = tokenRepository;
            _characterRepository = characterRepository;
            _mapRepository = mapRepository;
            _campaignRepository = campaignRepository;
            _mapper = mapper;
            _realtime = realtime;
        }

        public async Task CreateToken(TokenDto tokenDto, Guid characterId, Guid stageId, string originClientId)
        {
            try
            {
                if (tokenDto == null)
                    throw new AppException("Aucun token n'est fourni.");

                var character = await _characterRepository.FetchCharacterByIdAsync(characterId)
                    ?? throw new AppException("Le personnage n'existe pas.", 404);

                var stage = await _mapRepository.FetchMapStageAsync(stageId)
                    ?? throw new AppException("La carte n'existe pas.", 404);

                var token = new Token
                {
                    Character = character,
                    PositionX = tokenDto.PositionX,
                    PositionY = tokenDto.PositionY,
                    Rotation = tokenDto.Rotation,
                    StageId = stage.Id,
                    Stage = stage,
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow
                };

               var tokenCreated =  await _tokenRepository.CreateTokenAsync(token);
                if (originClientId != null)
                {
                    TokenDto payload = _mapper.Map<TokenDto>(tokenCreated);
                    await _realtime.BroadcastTokenCreated(token.StageId.ToString(), payload, originClientId);
                }
            }
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de créer le token.", ex);
            }
        }
        public async Task UpdateToken(TokenDto tokenDto,string originClientId)
        {
            try
            {
                var token = await _tokenRepository.FetchTokenByIdAsync(tokenDto.Id)
                    ?? throw new AppException("Token introuvable.", 404);   

                token.PositionX= tokenDto.PositionX;
                token.PositionY= tokenDto.PositionY;
                token.Rotation = tokenDto.Rotation;
                token.UpdatedAt = DateTime.UtcNow;
                await _tokenRepository.UpdateTokenAsync(token);
                if (originClientId != null)
                {
                    var payload = new TokenUpdatedPayload
                    {
                        Id = token.Id,
                        PositionX = token.PositionX,
                        PositionY = token.PositionY,
                        Rotation = token.Rotation,
                    };
                    await _realtime.BroadcastTokenUpdated(token.StageId.ToString(), payload, originClientId);
                }

            }
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de mettre à jour le token.", ex);
            }
        }
        public async Task DeleteToken(Guid id, string originClientId, Guid userId)
        {
            try
            {
                var token = await _tokenRepository.FetchTokenByIdAsync(id)
                        ?? throw new AppException("Token introuvable.", 404);

                var stage = await _mapRepository.FetchMapStageAsync(token.StageId)
                    ?? throw new AppException("Scène introuvable.", 404);
                //var role = await _campaignRepository.GetUserRoleAsync(stage.Map.Campaign.Id, userId);
                //if (role == null || role.Name != CampaignRole.GameMaster)
                //    throw new AppException("Seul le maître de jeu peut supprimer un token.", 403);

                await _tokenRepository.DeleteTokenAsync(token);
                if (originClientId != null)
                {
                    TokenDto payload = _mapper.Map<TokenDto>(token);
                    await _realtime.BroadcastTokenDeleted(token.StageId.ToString(),id.ToString(), originClientId);
                }
            }
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de supprimer le token.", ex);
            }
        }
        public async Task<ICollection<TokenDto>> FetchAllTokenInStage(Guid stageId)
        {
            try
            {
                var stage = await _mapRepository.FetchMapStageAsync(stageId)
                    ?? throw new AppException("La carte est introuvable");
                var tokens = await _tokenRepository.FetchAllTokenInStageAsync(stageId);
                return _mapper.Map<ICollection<TokenDto>>(tokens);
            }
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de récupérer les tokens.", ex);
            }
        }

        public async Task<ICollection<TokenDto>> FetchAllTokenByCharacterId(Guid characterId)
        {
            try
            {
                var character = await _characterRepository.FetchCharacterByIdAsync(characterId)
                    ?? throw new AppException("Le personnage est introuvable");
                var tokens = await _tokenRepository.FetchAllTokenByCharacterIdAsync(characterId);
                return _mapper.Map<ICollection<TokenDto>>(tokens);
            }
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de récupérer les tokens.", ex);
            }
        }

        public Task<Guid?> FindPlayerTokenStageAsync(Guid campaignId, Guid userId)
            => _tokenRepository.FindPlayerTokenStageAsync(campaignId, userId);

    }
}
