using Noctaris.DTOs.GameSystem;

namespace Noctaris.Services.GameSystemDefinitions
{
    /// <summary>Game system metadata editable from the admin page (rules, icon, visibility, order).</summary>
    public interface IGameSystemDefinitionService
    {
        /// <summary>Visible, non-deprecated systems ordered by SortOrder.</summary>
        Task<List<GameSystemDefinitionDto>> GetPublicAsync();

        /// <summary>All systems, hidden and deprecated included (SuperAdmin).</summary>
        Task<List<GameSystemDefinitionDto>> GetAllAsync();

        /// <summary>Updates the metadata; 404 if the system does not exist.</summary>
        Task<GameSystemDefinitionDto> UpdateAsync(Guid id, UpdateGameSystemDefinitionDto dto);
    }
}
