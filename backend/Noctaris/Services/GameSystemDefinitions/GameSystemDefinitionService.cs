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

            // Offering a system that has no code would create campaigns nobody can play.
            if (dto.IsVisible && !dto.IsDeprecated && !_registry.Has(def.Key))
                throw new AppException("Ce système n'a pas encore de code : il ne peut pas être proposé.", 400);

            def.IsVisible = dto.IsVisible;
            def.IsDeprecated = dto.IsDeprecated;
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

        public async Task EnsureDefinitionsAsync()
        {
            var existing = await _repository.FetchAllAsync(includeHidden: true);
            var known = existing.Select(d => d.Key).ToHashSet();
            var next = existing.Count == 0 ? 0 : existing.Max(d => d.SortOrder) + 1;
            var missing = _registry.All
                .Where(s => !known.Contains(s.Key))
                .OrderBy(s => s.Key, StringComparer.Ordinal)
                .Select(s => new GameSystemDefinition { Id = Guid.NewGuid(), Key = s.Key, IsVisible = true, SortOrder = next++ })
                .ToList();
            if (missing.Count > 0) await _repository.AddRangeAsync(missing);
        }

        private GameSystemDefinitionDto ToDto(GameSystemDefinition g) => new()
        {
            Id = g.Id,
            Key = g.Key,
            Label = _registry.Has(g.Key) ? _registry.Get(g.Key).Label : g.Key,
            IsVisible = g.IsVisible,
            IsDeprecated = g.IsDeprecated,
            SortOrder = g.SortOrder,
            HasImplementation = _registry.Has(g.Key),
        };
    }
}
