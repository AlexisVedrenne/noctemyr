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

        private static readonly string[] AnimationTypes = ["none", "pulse", "glow", "shake", "flash", "rotate"];
        private static readonly string[] AnimationSpeeds = ["slow", "normal", "fast"];
        private static readonly string[] AuraSizes = ["small", "medium", "large"];
        private static readonly System.Text.RegularExpressions.Regex KeyPattern = new("^[a-z0-9][a-z0-9_-]{0,49}$");
        private static readonly System.Text.RegularExpressions.Regex ColorPattern = new("^#[0-9a-fA-F]{6}$");
        private static readonly System.Text.RegularExpressions.Regex IconPattern = new("^mdi-[a-z0-9-]{1,60}$");

        public async Task<ICollection<ConditionDefinitionDto>> GetAllDefinitions()
        {
            var definitions = await _conditionRepository.GetAllDefinitionsAsync();
            var usage = await _conditionRepository.GetUsageCountsAsync();
            var dtos = _mapper.Map<ICollection<ConditionDefinitionDto>>(definitions);
            foreach (var dto in dtos)
                dto.UsageCount = usage.GetValueOrDefault(dto.Id);
            return dtos;
        }

        /// <summary>Same rules for create and update: what the renderer (TokenSprite) knows how to draw.</summary>
        private static void Validate(ConditionDefinitionDto dto)
        {
            if (string.IsNullOrWhiteSpace(dto.Label) || dto.Label.Trim().Length > 50)
                throw new AppException("Le nom est obligatoire (50 caractères au plus).", 400);
            if (!KeyPattern.IsMatch(dto.Key ?? string.Empty))
                throw new AppException("Identifiant invalide : lettres minuscules sans accent, chiffres, - et _ (50 au plus).", 400);
            if (!IconPattern.IsMatch(dto.IconMdi ?? string.Empty))
                throw new AppException("Icône invalide : un nom d'icône Material Design comme mdi-skull.", 400);
            if (!ColorPattern.IsMatch(dto.Color ?? string.Empty))
                throw new AppException("Couleur invalide : format #rrggbb attendu.", 400);
            if (!AnimationTypes.Contains(dto.AnimationType) || !AnimationSpeeds.Contains(dto.AnimationSpeed) || !AuraSizes.Contains(dto.AuraSize))
                throw new AppException("Animation, vitesse ou taille d'aura inconnue.", 400);
        }

        public async Task<ConditionDefinitionDto> CreateDefinition(ConditionDefinitionDto dto)
        {
            Validate(dto);
            if (await _conditionRepository.KeyExistsAsync(dto.Key))
                throw new AppException("Une condition utilise déjà cet identifiant.", 409);

            var definition = new ConditionDefinition
            {
                Key = dto.Key,
                Label = dto.Label.Trim(),
                IconMdi = dto.IconMdi,
                Color = dto.Color.ToLowerInvariant(),
                AnimationType = dto.AnimationType,
                AnimationSpeed = dto.AnimationSpeed,
                ShowAura = dto.ShowAura,
                AuraSize = dto.AuraSize,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };
            var created = await _conditionRepository.CreateDefinitionAsync(definition);
            var result = _mapper.Map<ConditionDefinitionDto>(created);
            await _realtime.BroadcastConditionDefinitionSaved(result);
            return result;
        }

        public async Task<ConditionDefinitionDto> UpdateDefinition(Guid id, ConditionDefinitionDto dto)
        {
            var definition = await _conditionRepository.GetDefinitionByIdAsync(id)
                ?? throw new AppException("Condition introuvable.", 404);

            Validate(dto);
            // The key is the stable reference (game systems, imports): fixed once created.
            if (dto.Key != definition.Key)
                throw new AppException("L'identifiant d'une condition ne peut pas être modifié.", 400);

            definition.Label = dto.Label.Trim();
            definition.IconMdi = dto.IconMdi;
            definition.Color = dto.Color.ToLowerInvariant();
            definition.AnimationType = dto.AnimationType;
            definition.AnimationSpeed = dto.AnimationSpeed;
            definition.ShowAura = dto.ShowAura;
            definition.AuraSize = dto.AuraSize;
            definition.UpdatedAt = DateTime.UtcNow;

            await _conditionRepository.UpdateDefinitionAsync(definition);

            // Tokens embed the definition in the stage snapshot: drop the cached ones that carry it.
            var placements = await _conditionRepository.GetPlacementsAsync(id);
            await _realtime.InvalidateStageSnapshotsAsync(placements.Select(p => p.StageId.ToString()).Distinct());

            var result = _mapper.Map<ConditionDefinitionDto>(definition);
            result.UsageCount = placements.Count;
            await _realtime.BroadcastConditionDefinitionSaved(result);
            return result;
        }

        public async Task DeleteDefinition(Guid id, string originClientId)
        {
            var definition = await _conditionRepository.GetDefinitionByIdAsync(id)
                ?? throw new AppException("Condition introuvable.", 404);

            // Read where it is applied before the cascade removes it, then tell each stage.
            var placements = await _conditionRepository.GetPlacementsAsync(id);
            await _conditionRepository.DeleteDefinitionAsync(definition);

            foreach (var p in placements)
                await _realtime.BroadcastConditionRemoved(p.StageId.ToString(), p.TokenId.ToString(), p.TokenConditionId.ToString(), originClientId);
            await _realtime.BroadcastConditionDefinitionDeleted(id);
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
