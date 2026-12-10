using AutoMapper;
using Noctaris.DTOs.Map;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Repositories.CampaignRepo;
using Noctaris.Repositories.MapRepo;
using Noctaris.Repositories.TokenRepo;
using Noctaris.Services.MediaService;
using Noctaris.Services.Realtime;
using Noctaris.Services.CharacterService;

namespace Noctaris.Services.MapService
{
    /// <summary>Stage portals: CRUD and token traversal.</summary>
    public interface IPortalService
    {
        Task<StagePortalDto> CreatePortal(Guid stageId, StagePortalDto dto, string? originClientId);
        Task<StagePortalDto> UpdatePortal(Guid portalId, StagePortalDto dto, string? originClientId);
        Task DeletePortal(Guid portalId, string? originClientId);
        Task<TokenDto> TraversePortal(Guid portalId, Guid tokenId, string? originClientId);
    }

    public class PortalService : IPortalService
    {
        private readonly IMapper _mapper;
        private readonly IMapRepository _mapRepository;
        private readonly IRealtimeNotifier _realtime;
        private readonly ITokenRepository _tokenRepository;

        private readonly ICharacterViewResolver _views;

        public PortalService(IMapper mapper, IMapRepository mapRepository, IRealtimeNotifier realtime, ITokenRepository tokenRepository,
            ICharacterViewResolver views)
        {
            _views = views;
            _mapper = mapper;
            _mapRepository = mapRepository;
            _realtime = realtime;
            _tokenRepository = tokenRepository;
        }

        public async Task<StagePortalDto> CreatePortal(Guid stageId, StagePortalDto dto, string? originClientId)
        {
            var stage = await _mapRepository.FetchMapStageAsync(stageId)
                ?? throw new AppException("Stage introuvable.", 404);

            var portal = new StagePortal
            {
                SourceStageId = stageId,
                TargetStageId = dto.TargetStageId,
                PosX = dto.PosX,
                PosY = dto.PosY,
                TargetX = dto.TargetX,
                TargetY = dto.TargetY,
                ReturnPortalId = dto.ReturnPortalId,
                Label = dto.Label,
                Icon = string.IsNullOrEmpty(dto.Icon) ? "mdi-door" : dto.Icon,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow,
            };

            await _mapRepository.CreatePortalAsync(portal);
            var updatedStage = await _mapRepository.FetchMapStageAsync(stageId);
            var stageDto = _mapper.Map<MapStageDto>(updatedStage);
            await _realtime.BroadcastStageUpdated(stageId.ToString(), stageDto, originClientId ?? string.Empty);
            return _mapper.Map<StagePortalDto>(portal);
        }

        public async Task<StagePortalDto> UpdatePortal(Guid portalId, StagePortalDto dto, string? originClientId)
        {
            var portal = await _mapRepository.FetchPortalByIdAsync(portalId)
                ?? throw new AppException("Portail introuvable.", 404);

            portal.PosX = dto.PosX;
            portal.PosY = dto.PosY;
            portal.TargetX = dto.TargetX;
            portal.TargetY = dto.TargetY;
            portal.TargetStageId = dto.TargetStageId;
            portal.ReturnPortalId = dto.ReturnPortalId;
            portal.Label = dto.Label;
            portal.Icon = string.IsNullOrEmpty(dto.Icon) ? "mdi-door" : dto.Icon;
            portal.UpdatedAt = DateTime.UtcNow;

            await _mapRepository.UpdatePortalAsync(portal);
            var updatedStage = await _mapRepository.FetchMapStageAsync(portal.SourceStageId);
            var stageDto = _mapper.Map<MapStageDto>(updatedStage);
            await _realtime.BroadcastStageUpdated(portal.SourceStageId.ToString(), stageDto, originClientId ?? string.Empty);
            return _mapper.Map<StagePortalDto>(portal);
        }

        public async Task DeletePortal(Guid portalId, string? originClientId)
        {
            var portal = await _mapRepository.FetchPortalByIdAsync(portalId)
                ?? throw new AppException("Portail introuvable.", 404);

            var sourceStageId = portal.SourceStageId;
            await _mapRepository.DeletePortalAsync(portal);
            var updatedStage = await _mapRepository.FetchMapStageAsync(sourceStageId);
            var stageDto = _mapper.Map<MapStageDto>(updatedStage);
            await _realtime.BroadcastStageUpdated(sourceStageId.ToString(), stageDto, originClientId ?? string.Empty);
        }

        public async Task<TokenDto> TraversePortal(Guid portalId, Guid tokenId, string? originClientId)
        {
            var portal = await _mapRepository.FetchPortalByIdAsync(portalId)
                ?? throw new AppException("Portail introuvable.", 404);

            var token = await _tokenRepository.FetchTokenByIdAsync(tokenId)
                ?? throw new AppException("Token introuvable.", 404);

            if (token.StageId != portal.SourceStageId)
                throw new AppException("Ce token n'est pas sur la scène source du portail.", 400);

            var sourceStageId = token.StageId.ToString();
            token.StageId = portal.TargetStageId;

            // Destination dynamique : portail retour → sa position ; sinon spawn point du stage cible
            if (portal.ReturnPortal != null)
            {
                token.PositionX = portal.ReturnPortal.PosX;
                token.PositionY = portal.ReturnPortal.PosY;
            }
            else if (portal.TargetStage != null && (portal.TargetStage.SpawnPointX != 0 || portal.TargetStage.SpawnPointY != 0))
            {
                token.PositionX = portal.TargetStage.SpawnPointX;
                token.PositionY = portal.TargetStage.SpawnPointY;
            }
            else
            {
                token.PositionX = portal.TargetX;
                token.PositionY = portal.TargetY;
            }

            token.UpdatedAt = DateTime.UtcNow;

            await _tokenRepository.UpdateTokenAsync(token);
            var updatedToken = await _tokenRepository.FetchTokenByIdAsync(tokenId);
            var tokenDto = _mapper.Map<TokenDto>(updatedToken);
            await _views.ApplyToTokensAsync([tokenDto], portal.SourceStage.Map.Campaign.Id);

            var campaignId = portal.SourceStage.Map.Campaign.Id.ToString();
            await _realtime.BroadcastTokenMovedToStage(campaignId, sourceStageId, portal.TargetStageId.ToString(), tokenDto, originClientId);
            return tokenDto;
        }
    }
}
