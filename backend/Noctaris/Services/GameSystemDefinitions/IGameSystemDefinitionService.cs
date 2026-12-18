using Noctaris.DTOs.GameSystem;

namespace Noctaris.Services.GameSystemDefinitions
{
    /// <summary>Game systems offered on this instance (visibility, deprecation, order; admin page).</summary>
    public interface IGameSystemDefinitionService
    {
        /// <summary>
        /// Every system with its flags, ordered by SortOrder: campaigns keep finding their own system
        /// even once it is hidden or deprecated. Screens offer only the visible, non-deprecated ones.
        /// </summary>
        Task<List<GameSystemDefinitionDto>> GetPublicAsync();

        /// <summary>All systems, hidden and deprecated included (SuperAdmin).</summary>
        Task<List<GameSystemDefinitionDto>> GetAllAsync();

        /// <summary>Offered / deprecated; 404 if the system does not exist.</summary>
        Task<GameSystemDefinitionDto> UpdateAsync(Guid id, UpdateGameSystemDefinitionDto dto);

        /// <summary>Rewrites the order from the full list of ids (400 if one is missing or unknown).</summary>
        Task<List<GameSystemDefinitionDto>> ReorderAsync(IReadOnlyList<Guid> orderedIds);

        /// <summary>400 unless the key names a system offered for new campaigns (visible, not deprecated, with code).</summary>
        Task EnsureOfferableAsync(string key);

        /// <summary>
        /// Startup: a definition for each system that has code and none yet (offered, after the others),
        /// so adding a system needs no migration.
        /// </summary>
        Task EnsureDefinitionsAsync();
    }
}
