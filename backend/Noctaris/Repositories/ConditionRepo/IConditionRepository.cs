using Noctaris.Entities;

namespace Noctaris.Repositories.ConditionRepo
{
    public interface IConditionRepository
    {
        Task<ICollection<ConditionDefinition>> GetAllDefinitionsAsync();
        Task<ConditionDefinition?> GetDefinitionByIdAsync(Guid id);
        Task<ConditionDefinition> CreateDefinitionAsync(ConditionDefinition definition);
        Task UpdateDefinitionAsync(ConditionDefinition definition);
        Task DeleteDefinitionAsync(ConditionDefinition definition);

        Task<TokenCondition?> GetTokenConditionByIdAsync(Guid id);
        Task<TokenCondition> AddConditionToTokenAsync(TokenCondition condition);
        Task RemoveConditionFromTokenAsync(TokenCondition condition);
    }
}
