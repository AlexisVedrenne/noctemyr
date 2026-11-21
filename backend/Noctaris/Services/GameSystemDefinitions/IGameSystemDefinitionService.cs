using Noctaris.DTOs.GameSystem;

namespace Noctaris.Services.GameSystemDefinitions
{
    /// <summary>Game system metadata editable from the admin page (rules, icon, visibility, order).</summary>
    public interface IGameSystemDefinitionService
    {
        /// <summary>
        /// Every system with its flags, ordered by SortOrder: campaigns keep finding their own system
        /// even once it is hidden or deprecated. Screens offer only the visible, non-deprecated ones.
        /// </summary>
        Task<List<GameSystemDefinitionDto>> GetPublicAsync();

        /// <summary>All systems, hidden and deprecated included (SuperAdmin).</summary>
        Task<List<GameSystemDefinitionDto>> GetAllAsync();

        /// <summary>Updates the metadata; 404 if the system does not exist.</summary>
        Task<GameSystemDefinitionDto> UpdateAsync(Guid id, UpdateGameSystemDefinitionDto dto);

        /// <summary>Rewrites the order from the full list of ids (400 if one is missing or unknown).</summary>
        Task<List<GameSystemDefinitionDto>> ReorderAsync(IReadOnlyList<Guid> orderedIds);

        /// <summary>400 unless the key names a system offered for new campaigns (visible, not deprecated, with code).</summary>
        Task EnsureOfferableAsync(string key);
    }
}
