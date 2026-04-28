using AutoMapper;
using Noctaris.DTOs.Condition;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Repositories.ConditionRepo;
using Noctaris.Repositories.TokenRepo;
using Noctaris.Services.Realtime;

namespace Noctaris.Services.ConditionService
{
    public class ConditionService : IConditionService
    {
        private readonly IConditionRepository _conditionRepository;
        private readonly ITokenRepository _tokenRepository;
        private readonly IMapper _mapper;
        private readonly IRealtimeNotifier _realtime;

        public ConditionService(
            IConditionRepository conditionRepository,
            ITokenRepository tokenRepository,
            IMapper mapper,
            IRealtimeNotifier realtime)
        {
            _conditionRepository = conditionRepository;
            _tokenRepository = tokenRepository;
            _mapper = mapper;
            _realtime = realtime;
        }

        public async Task<ICollection<ConditionDefinitionDto>> GetAllDefinitions()
        {
            var definitions = await _conditionRepository.GetAllDefinitionsAsync();
            return _mapper.Map<ICollection<ConditionDefinitionDto>>(definitions);
        }

        public async Task<ConditionDefinitionDto> CreateDefinition(ConditionDefinitionDto dto)
        {
            var definition = new ConditionDefinition
            {
                Key = dto.Key,
                Label = dto.Label,
                IconMdi = dto.IconMdi,
                Color = dto.Color,
                AnimationType = dto.AnimationType,
                AnimationSpeed = dto.AnimationSpeed,
                ShowAura = dto.ShowAura,
                AuraSize = dto.AuraSize,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };
            var created = await _conditionRepository.CreateDefinitionAsync(definition);
            return _mapper.Map<ConditionDefinitionDto>(created);
        }

        public async Task<ConditionDefinitionDto> UpdateDefinition(Guid id, ConditionDefinitionDto dto)
        {
            var definition = await _conditionRepository.GetDefinitionByIdAsync(id)
                ?? throw new AppException("Condition introuvable.", 404);

            definition.Key = dto.Key;
            definition.Label = dto.Label;
            definition.IconMdi = dto.IconMdi;
            definition.Color = dto.Color;
            definition.AnimationType = dto.AnimationType;
            definition.AnimationSpeed = dto.AnimationSpeed;
            definition.ShowAura = dto.ShowAura;
            definition.AuraSize = dto.AuraSize;
            definition.UpdatedAt = DateTime.UtcNow;

            await _conditionRepository.UpdateDefinitionAsync(definition);
            return _mapper.Map<ConditionDefinitionDto>(definition);
        }

        public async Task DeleteDefinition(Guid id)
        {
            var definition = await _conditionRepository.GetDefinitionByIdAsync(id)
                ?? throw new AppException("Condition introuvable.", 404);
            await _conditionRepository.DeleteDefinitionAsync(definition);
        }

        public async Task<TokenConditionDto> AddConditionToToken(Guid tokenId, AddTokenConditionDto dto, string? originClientId)
        {
            var token = await _tokenRepository.FetchTokenByIdAsync(tokenId)
                ?? throw new AppException("Token introuvable.", 404);

            var definition = await _conditionRepository.GetDefinitionByIdAsync(dto.ConditionDefinitionId)
                ?? throw new AppException("Condition introuvable.", 404);

            var tokenCondition = new TokenCondition
            {
                TokenId = tokenId,
                ConditionDefinitionId = dto.ConditionDefinitionId,
                Source = dto.Source,
                Duration = dto.Duration,
                AppliedAt = DateTime.UtcNow
            };

            var created = await _conditionRepository.AddConditionToTokenAsync(tokenCondition);
            var result = _mapper.Map<TokenConditionDto>(created);

            if (originClientId != null)
                await _realtime.BroadcastConditionAdded(token.StageId.ToString(), tokenId.ToString(), result, originClientId);

            return result;
        }

        public async Task RemoveConditionFromToken(Guid tokenId, Guid conditionId, string? originClientId)
        {
            var token = await _tokenRepository.FetchTokenByIdAsync(tokenId)
                ?? throw new AppException("Token introuvable.", 404);

            var condition = await _conditionRepository.GetTokenConditionByIdAsync(conditionId)
                ?? throw new AppException("Condition du token introuvable.", 404);

            if (condition.TokenId != tokenId)
                throw new AppException("Cette condition n'appartient pas à ce token.", 403);

            await _conditionRepository.RemoveConditionFromTokenAsync(condition);

            if (originClientId != null)
                await _realtime.BroadcastConditionRemoved(token.StageId.ToString(), tokenId.ToString(), conditionId.ToString(), originClientId);
        }
    }
}
