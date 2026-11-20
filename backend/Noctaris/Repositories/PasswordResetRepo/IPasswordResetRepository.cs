using Noctaris.Entities;

namespace Noctaris.Repositories.PasswordResetRepo
{
    public interface IPasswordResetRepository
    {
        /// <summary>Invalidates the user's unused tokens and stores <paramref name="token"/>, in one save.</summary>
        Task ReplaceTokenAsync(PasswordResetToken token);

        /// <summary>
        /// Marks a valid (unused, unexpired) token used and returns its user, tracked; null if the token
        /// is unknown, used or expired. The mark is one atomic UPDATE, so two concurrent requests with
        /// the same token cannot both succeed.
        /// </summary>
        Task<User?> ConsumeTokenAsync(string token);

        /// <summary>Unused and not expired, without consuming it.</summary>
        Task<bool> IsTokenValidAsync(string token);
    }
}
