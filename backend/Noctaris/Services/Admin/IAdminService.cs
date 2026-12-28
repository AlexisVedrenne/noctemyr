using Noctaris.DTOs.Admin;

namespace Noctaris.Services.Admin
{
    public interface IAdminService
    {
        Task<ICollection<AdminUserDto>> GetAllUsers();
        Task<AdminUserDto> UpdateUser(Guid callerId, Guid userId, AdminUpdateUserDto dto);
        /// <summary>Limit of one account in MB: 0 = none, null = the instance's.</summary>
        Task<AdminUserDto> SetStorageLimit(Guid userId, int? limitMb);
        Task DeleteUser(Guid callerId, Guid userId);
        Task<ICollection<AdminInvitationDto>> GetAllInvitations();
        Task RevokeInvitation(Guid invitationId);
        Task<AdminInvitationDto> ExtendInvitation(Guid invitationId);
        Task SendPasswordReset(Guid userId, bool english);
    }
}
