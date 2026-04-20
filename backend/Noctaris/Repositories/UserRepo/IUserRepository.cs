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
    }
}
