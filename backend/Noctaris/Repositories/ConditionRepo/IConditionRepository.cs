using Noctaris.Entities;

namespace Noctaris.Repositories.ConditionRepo
{
    public record ConditionPlacement(Guid TokenConditionId, Guid TokenId, Guid StageId);

    public interface IConditionRepository
    {
        Task<ICollection<ConditionDefinition>> GetAllDefinitionsAsync();
        Task<ConditionDefinition?> GetDefinitionByIdAsync(Guid id);
        Task<ConditionDefinition> CreateDefinitionAsync(ConditionDefinition definition);
        Task UpdateDefinitionAsync(ConditionDefinition definition);
        Task DeleteDefinitionAsync(ConditionDefinition definition);
        Task<bool> KeyExistsAsync(string key);
        /// <summary>Number of tokens carrying each definition (definitions never applied are absent).</summary>
        Task<Dictionary<Guid, int>> GetUsageCountsAsync();
        /// <summary>Every token where the definition is applied, with its stage.</summary>
        Task<List<ConditionPlacement>> GetPlacementsAsync(Guid definitionId);

        Task<TokenCondition?> GetTokenConditionByIdAsync(Guid id);
        Task<TokenCondition> AddConditionToTokenAsync(TokenCondition condition);
        Task RemoveConditionFromTokenAsync(TokenCondition condition);
    }
}
