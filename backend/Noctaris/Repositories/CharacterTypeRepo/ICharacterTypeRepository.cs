using Noctaris.Entities;

namespace Noctaris.Repositories.CharacterTypeRepo
{
    /// <summary>Character types, owned by an account (each account manages its own).</summary>
    public interface ICharacterTypeRepository
    {
        Task<CharacterType?> FetchCharacterTypeByIdAsync(Guid id);
        /// <summary>Case-insensitive lookup among one account's types.</summary>
        Task<CharacterType?> FetchByOwnerAndNameAsync(Guid ownerId, string name);
        Task<ICollection<CharacterType>> FetchByOwnerAsync(Guid ownerId);
        Task<Guid> CreateCharacterTypeAsync(CharacterType characterType);
        /// <summary>Characters per type (types never used are absent).</summary>
        Task<Dictionary<Guid, int>> GetCharacterCountsAsync(IEnumerable<Guid> typeIds);
        Task<int> CountCharactersAsync(Guid typeId);
        /// <summary>Saves a tracked entity (fetched from this context).</summary>
        Task UpdateCharacterTypeAsync(CharacterType characterType);
        /// <summary>Moves the characters of a type to another, then deletes it, in one save.</summary>
        Task ReplaceAndDeleteAsync(CharacterType characterType, Guid? replacementId);
        /// <summary>
        /// Types from before per-account types (no owner): every world owner gets a copy of each
        /// (unless they already have one of that name), characters move to the copy of their world's
        /// owner, accounts still without any type get the default ones, then the old types go.
        /// Does nothing once done. Returns the number of old types converted.
        /// </summary>
        Task<int> GiveOwnerlessTypesToOwnersAsync();
    }
}
