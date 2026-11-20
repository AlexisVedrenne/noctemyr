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
            var defs = await _repository.FetchAllAsync(includeHidden: false);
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

            def.Description = dto.Description;
            def.RulesContent = dto.RulesContent;
            def.IconUrl = dto.IconUrl;
            def.ConfigJson = dto.ConfigJson;
            def.IsVisible = dto.IsVisible;
            def.IsDeprecated = dto.IsDeprecated;
            def.SortOrder = dto.SortOrder;
            def.UpdatedAt = DateTime.UtcNow;

            await _repository.UpdateAsync(def);
            return ToDto(def);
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
