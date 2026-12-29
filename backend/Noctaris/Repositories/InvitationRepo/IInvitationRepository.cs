using Noctaris.Entities;

namespace Noctaris.Repositories.InvitationRepo
{
    /// <summary>Account invitations (sign-up links created by a SuperAdmin), not campaign invitations.</summary>
    public interface IInvitationRepository
    {
        /// <summary>Those made by an admin (not the links asked through open registration).</summary>
        Task<ICollection<Invitation>> FetchAllAsync();
        Task<Invitation?> FetchByIdAsync(Guid id);
        Task<Invitation?> FetchUnusedByTokenAsync(string token);
        Task CreateAsync(Invitation invitation);
        Task UpdateAsync(Invitation invitation);
        Task DeleteAsync(Invitation invitation);

        /// <summary>
        /// Saves a link asked through open registration, in place of the previous ones of this address;
        /// expired links of the same kind go too.
        /// </summary>
        Task ReplaceSignupAsync(Invitation invitation);

        /// <summary>Creates the invited user and marks the invitation used, in one save.</summary>
        Task ConsumeAsync(Invitation invitation, User newUser, bool english);
    }
}
