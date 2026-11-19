using Noctaris.Entities;

namespace Noctaris.Repositories.UserRepo
{
    public interface IUserRepository
    {
        Task<User?> GetByPseudoAsync(string pseudo);
        Task<User?> GetByEmailAsync(string email);
        Task<User?> GetByIdAsync(Guid id);
        Task AddUserAsync(User user);
        Task UpdateUserAsync(User user);
        Task<ICollection<User>> GetAllAsync();
        Task DeleteUserAsync(User user);
        Task<bool> AnyUserAsync();

        /// <summary>
        /// Adds <paramref name="user"/> only if no user exists yet, in a serializable transaction
        /// (two concurrent bootstraps cannot both win). False when a user already exists.
        /// </summary>
        Task<bool> CreateFirstUserAsync(User user);
    }
}
