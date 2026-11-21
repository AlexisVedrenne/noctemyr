using Microsoft.Extensions.Caching.Memory;
using Noctaris.Repositories.UserRepo;

namespace Noctaris.Services.Access
{
    /// <summary>
    /// Whether an account may still use its JWT: it exists and is enabled.
    /// Checked on every authenticated request (REST and SignalR handshake), so the
    /// answer is cached briefly; the admin service invalidates it on change.
    /// </summary>
    public interface IUserStatusCache
    {
        Task<bool> IsActiveAsync(Guid userId);
        void Invalidate(Guid userId);
    }

    public class UserStatusCache : IUserStatusCache
    {
        private static readonly TimeSpan Ttl = TimeSpan.FromMinutes(1);
        private readonly IMemoryCache _cache;
        private readonly IServiceScopeFactory _scopes;

        public UserStatusCache(IMemoryCache cache, IServiceScopeFactory scopes)
        {
            _cache = cache;
            _scopes = scopes;
        }

        public async Task<bool> IsActiveAsync(Guid userId)
        {
            if (_cache.TryGetValue(Key(userId), out bool active))
                return active;

            using var scope = _scopes.CreateScope();
            var users = scope.ServiceProvider.GetRequiredService<IUserRepository>();
            active = await users.IsEnabledAsync(userId) ?? false;
            _cache.Set(Key(userId), active, Ttl);
            return active;
        }

        public void Invalidate(Guid userId) => _cache.Remove(Key(userId));

        private static string Key(Guid userId) => $"user-active:{userId}";
    }
}
