using Noctaris.Entities;

namespace Noctaris.Repositories.UserRepo
{
    public interface IUserRepository
    {
        Task<User?> GetByPseudoAsync(string pseudo);
        Task<User?> GetByEmailAsync(string email);
        Task<User?> GetByIdAsync(Guid id);
        Task AddUserAsync(User user, bool english);
        Task UpdateUserAsync(User user);
        Task<ICollection<User>> GetAllAsync();
        Task<bool> AnyUserAsync();
        Task<List<Guid>> GetIdsByEmailDomainAsync(string domain, DateTime createdBefore);

        /// <summary>Null when the user does not exist.</summary>
        Task<bool?> IsEnabledAsync(Guid id);
        Task SetLastLoginAsync(Guid id, DateTime at);

        /// <summary>
        /// What deleting each user would take with them (worlds cascade to campaigns,
        /// campaigns to every character in them). Only users owning something are listed.
        /// </summary>
        Task<Dictionary<Guid, UserOwnershipCounts>> GetOwnershipCountsAsync(Guid? userId = null);

        /// <summary>
        /// Adds <paramref name="user"/> only if no user exists yet, in a serializable transaction
        /// (two concurrent bootstraps cannot both win). False when a user already exists.
        /// </summary>
        Task<bool> CreateFirstUserAsync(User user, bool english);
    }

    public record UserOwnershipCounts(int Worlds, int Campaigns, int OtherPlayersCharacters);
}
