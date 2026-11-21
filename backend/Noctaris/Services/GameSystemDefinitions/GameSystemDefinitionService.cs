using Noctaris.DTOs.GameSystem;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.GameSystems;
using Noctaris.Repositories.GameSystemRepo;

namespace Noctaris.Services.GameSystemDefinitions
{
    public class GameSystemDefinitionService : IGameSystemDefinitionService
    {
        private readonly IGameSystemRepository _repository;
        private readonly GameSystemRegistry _registry;

        public GameSystemDefinitionService(IGameSystemRepository repository, GameSystemRegistry registry)
        {
            _repository = repository;
            _registry = registry;
        }

        public async Task<List<GameSystemDefinitionDto>> GetPublicAsync()
        {
            // All of them: an existing campaign must still find a hidden or deprecated system.
            var defs = await _repository.FetchAllAsync(includeHidden: true);
            return defs.Select(ToDto).ToList();
        }

        public async Task<List<GameSystemDefinitionDto>> GetAllAsync()
        {
            var defs = await _repository.FetchAllAsync(includeHidden: true);
            return defs.Select(ToDto).ToList();
        }

        public async Task<GameSystemDefinitionDto> UpdateAsync(Guid id, UpdateGameSystemDefinitionDto dto)
        {
            var def = await _repository.FetchByIdAsync(id)
                ?? throw new AppException("Système de jeu introuvable.", 404);

            var iconUrl = string.IsNullOrWhiteSpace(dto.IconUrl) ? null : dto.IconUrl.Trim();
            if (iconUrl != null && (iconUrl.Length > 500
                || !Uri.TryCreate(iconUrl, UriKind.Absolute, out var uri)
                || (uri.Scheme != Uri.UriSchemeHttps && uri.Scheme != Uri.UriSchemeHttp)))
                throw new AppException("L'icône doit être une adresse http(s) de 500 caractères au plus.", 400);
            // Offering a system that has no code would create campaigns nobody can play.
            if (dto.IsVisible && !dto.IsDeprecated && !_registry.Has(def.Key))
                throw new AppException("Ce système n'a pas encore de code : il ne peut pas être proposé.", 400);
            if (dto.SortOrder < 0)
                throw new AppException("Ordre invalide.", 400);

            def.Description = dto.Description;
            def.RulesContent = dto.RulesContent;
            def.IconUrl = iconUrl;
            def.ConfigJson = dto.ConfigJson;
            def.IsVisible = dto.IsVisible;
            def.IsDeprecated = dto.IsDeprecated;
            def.SortOrder = dto.SortOrder;
            def.UpdatedAt = DateTime.UtcNow;

            await _repository.UpdateAsync(def);
            return ToDto(def);
        }

        public async Task<List<GameSystemDefinitionDto>> ReorderAsync(IReadOnlyList<Guid> orderedIds)
        {
            var all = await _repository.FetchAllAsync(includeHidden: true);
            if (orderedIds.Count != all.Count || orderedIds.Distinct().Count() != all.Count || all.Any(d => !orderedIds.Contains(d.Id)))
                throw new AppException("L'ordre doit contenir chaque système une seule fois.", 400);

            await _repository.UpdateOrderAsync(orderedIds);
            return (await _repository.FetchAllAsync(includeHidden: true)).Select(ToDto).ToList();
        }

        public async Task EnsureOfferableAsync(string key)
        {
            var def = await _repository.FetchByKeyAsync(key);
            if (def == null || !def.IsVisible || def.IsDeprecated || !_registry.Has(key))
                throw new AppException("Ce système de jeu n'est pas proposé pour une nouvelle campagne.", 400);
        }

        private GameSystemDefinitionDto ToDto(GameSystemDefinition g) => new()
        {
            Id = g.Id,
            Key = g.Key,
            Label = g.Label,
            Description = g.Description,
            RulesContent = g.RulesContent,
            IconUrl = g.IconUrl,
            ConfigJson = g.ConfigJson,
            IsVisible = g.IsVisible,
            IsDeprecated = g.IsDeprecated,
            SortOrder = g.SortOrder,
            HasImplementation = _registry.Has(g.Key),
        };
    }
}
