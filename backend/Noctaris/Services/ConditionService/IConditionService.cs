using Noctaris.DTOs.Condition;

namespace Noctaris.Services.ConditionService
{
    public interface IConditionService
    {
        Task<ICollection<ConditionDefinitionDto>> GetAllDefinitions();
        Task<ConditionDefinitionDto> CreateDefinition(ConditionDefinitionDto dto);
        Task<ConditionDefinitionDto> UpdateDefinition(Guid id, ConditionDefinitionDto dto);
        Task DeleteDefinition(Guid id, string originClientId);

        Task<TokenConditionDto> AddConditionToToken(Guid tokenId, AddTokenConditionDto dto, string? originClientId);
        Task RemoveConditionFromToken(Guid tokenId, Guid conditionId, string? originClientId);
    }
}
