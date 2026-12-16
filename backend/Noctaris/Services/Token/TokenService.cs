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
using Noctaris.Services.InventoryService;
using Noctaris.Services.CharacterService;
using Noctaris.Services.Access;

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
        private readonly IInventoryService _inventoryService;
        private readonly ICharacterViewResolver _views;
        private readonly ICampaignAccessService _access;

        public TokenService(ITokenRepository tokenRepository, IMapper mapper, ICharacterRepository characterRepository, IMapRepository mapRepository, ICampaignRepository campaignRepository, IRealtimeNotifier realtime, IInventoryService inventoryService,
            ICharacterViewResolver views, ICampaignAccessService access)
        {
            _views = views;
            _access = access;
            _inventoryService = inventoryService;
            _tokenRepository = tokenRepository;
            _characterRepository = characterRepository;
            _mapRepository = mapRepository;
            _campaignRepository = campaignRepository;
            _mapper = mapper;
            _realtime = realtime;
        }

        public async Task CreateToken(TokenDto tokenDto, Guid characterId, Guid stageId, string originClientId)
        {
             if (tokenDto == null)
                 throw new AppException("Aucun token n'est fourni.");

             var character = await _characterRepository.FetchCharacterByIdAsync(characterId)
                 ?? throw new AppException("Le personnage n'existe pas.", 404);

             var stage = await _mapRepository.FetchMapStageAsync(stageId)
                 ?? throw new AppException("La carte n'existe pas.", 404);

             // Version of the character this stage's campaign uses (shared character, sync off = its copy).
             var campaignId = await _access.GetCampaignIdForStageAsync(stage.Id)
                 ?? throw new AppException("La carte n'existe pas.", 404);
             var version = await _views.ForCampaignAsync(character, campaignId);

             var token = new Token
             {
                 Character = character,
                 PositionX = tokenDto.PositionX,
                 PositionY = tokenDto.PositionY,
                 Rotation = tokenDto.Rotation,
                 // Perso non lié : chaque token part d'une copie de la fiche.
                 SheetData = version.Fields.TokensShareSheet ? null : version.Fields.SheetData,
                 StageId = stage.Id,
                 Stage = stage,
                 CreatedAt = DateTime.UtcNow,
                 UpdatedAt = DateTime.UtcNow
             };

            var tokenCreated =  await _tokenRepository.CreateTokenAsync(token);
            // Tokens with their own inventory start from a copy of the character's.
            await _inventoryService.CopyTemplateToTokensAsync(version, [tokenCreated.Id]);
             if (originClientId != null)
             {
                 TokenDto payload = _mapper.Map<TokenDto>(tokenCreated);
                 await _views.ApplyToTokensAsync([payload], campaignId);
                 await _realtime.BroadcastTokenCreated(token.StageId.ToString(), payload, originClientId);
             }
        }
        public async Task UpdateToken(TokenDto tokenDto,string originClientId)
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
        public async Task SetBossAsync(Guid id, bool isBoss, string originClientId)
        {
            var token = await _tokenRepository.FetchTokenByIdAsync(id)
                ?? throw new AppException("Token introuvable.", 404);
            if (token.IsBoss == isBoss) return;
            token.IsBoss = isBoss;
            await _tokenRepository.UpdateTokenAsync(token);
            await _realtime.BroadcastTokenBossChanged(token.StageId.ToString(), token.Id.ToString(), isBoss, originClientId);
        }

        public async Task DeleteToken(Guid id, string originClientId, Guid userId)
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
        public async Task<ICollection<TokenDto>> FetchAllTokenInStage(Guid stageId)
        {
            var stage = await _mapRepository.FetchMapStageAsync(stageId)
                ?? throw new AppException("La carte est introuvable");
            var tokens = await _tokenRepository.FetchAllTokenInStageAsync(stageId);
            var dtos = _mapper.Map<List<TokenDto>>(tokens);
            await _views.ApplyToStageTokensAsync(dtos, stageId);
            return dtos;
        }

        public async Task<ICollection<TokenDto>> FetchAllTokenByCharacterId(Guid characterId, Guid campaignId)
        {
            var character = await _characterRepository.FetchCharacterByIdAsync(characterId)
                ?? throw new AppException("Le personnage est introuvable");
            var tokens = await _tokenRepository.FetchAllTokenByCharacterIdAsync(characterId, campaignId);
            var dtos = _mapper.Map<List<TokenDto>>(tokens);
            await _views.ApplyToTokensAsync(dtos, campaignId);
            return dtos;
        }

        public Task<Guid?> FindPlayerTokenStageAsync(Guid campaignId, Guid userId)
            => _tokenRepository.FindPlayerTokenStageAsync(campaignId, userId);

    }
}
